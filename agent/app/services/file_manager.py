import os
import shutil
from pathlib import Path
from fastapi import APIRouter, HTTPException, UploadFile
from pydantic import BaseModel
from typing import List, Dict, Any, Generator

ALLOWED_DIRS = [
    Path("/opt").resolve(),
    Path("/etc").resolve(),
    Path("/var/log").resolve(),
    Path("/home").resolve(),
    Path("/root").resolve(),
]
MAX_FILE_SIZE = 2 * 1024 * 1024

def get_safe_path(requested_path: str) -> Path:
    target = Path(requested_path).resolve()
    is_safe = any(target.is_relative_to(base) for base in ALLOWED_DIRS)
    if not is_safe:
        raise HTTPException(status_code=403, detail="Access Denied. Path is outside allowed directories.")
    return target

def get_files_list(path: str = "/opt") -> List[Dict[str, Any]]:
    target_dir = get_safe_path(path)
    if not target_dir.exists() or not target_dir.is_dir():
        raise HTTPException(status_code=404, detail="Directory not found.")

    result = []
    try:
        for item in target_dir.iterdir():
            result.append({
                "name": item.name,
                "path": str(item),
                "is_directory": os.path.isdir(str(item)),
                "size": item.stat().st_size if item.is_file() else 0,
                "extension": item.suffix if item.is_file() else ""
            })
    except PermissionError:
        raise HTTPException(status_code=403, detail="Permission denied to read this directory.")

    result.sort(key=lambda x: (not x["is_directory"], x["name"].lower()))
    return result

def read_file_content(path: str) -> Dict[str, str]:
    target_file = get_safe_path(path)
    if not target_file.is_file():
        raise HTTPException(status_code=400, detail="Target is not a file.")
    if target_file.stat().st_size > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail=f"File too large. Max allowed size is {MAX_FILE_SIZE / 1024 / 1024}MB.")
    
    try:
        with open(target_file, "r", encoding="utf-8") as f:
            return {"content": f.read()}
    except UnicodeDecodeError:
        raise HTTPException(status_code=400, detail="Cannot read binary files.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

def write_file_content(path: str, content: str) -> Dict[str, str]:
    target_file = get_safe_path(path)
    try:
        target_file.parent.mkdir(parents=True, exist_ok=True)
        with open(target_file, "w", encoding="utf-8") as f:
            f.write(content)
        return {"message": "File saved successfully.", "path": str(target_file)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

def create_directory(path: str) -> Dict[str, str]:
    target_dir = get_safe_path(path)
    if target_dir.exists():
        raise HTTPException(status_code=400, detail="Directory or file already exists at this path.")
    try:
        target_dir.mkdir(parents=True, exist_ok=True)
        return {"message": "Directory created successfully.", "path": str(target_dir)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

def delete_item(path: str) -> Dict[str, str]:
    target = get_safe_path(path)
    if not target.exists():
        raise HTTPException(status_code=404, detail="Path not found.")
    try:
        if target.is_file():
            target.unlink()
        elif target.is_dir():
            shutil.rmtree(target)
        return {"message": f"Deleted '{target.name}' successfully."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

def rename_item(path: str, new_name: str) -> Dict[str, str]:
    target = get_safe_path(path)
    if not target.exists():
        raise HTTPException(status_code=404, detail="Path not found.")
    if "/" in new_name or "\\" in new_name:
        raise HTTPException(status_code=400, detail="New name cannot contain slashes.")

    new_target = target.parent / new_name
    if new_target.exists():
        raise HTTPException(status_code=400, detail="A file or folder with the new name already exists.")
    try:
        target.rename(new_target)
        return {"message": "Renamed successfully.", "new_path": str(new_target)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

def get_download_path(path: str) -> Path:
    if '\x00' in path:
        raise HTTPException(status_code=400, detail="Invalid path.")
    target_file = get_safe_path(path)
    if not target_file.exists() or target_file.is_dir():
        raise HTTPException(status_code=404, detail="File not found.")
    return target_file

def iter_file_chunks(target_file: Path, chunk_size: int = 65536) -> Generator[bytes, None, None]:
    with open(target_file, "rb") as f:
        while chunk := f.read(chunk_size):
            yield chunk

async def save_uploaded_file(path: str, file: UploadFile) -> Dict[str, Any]:
    if '\x00' in path:
        raise HTTPException(status_code=400, detail="Invalid path.")
    target_file = get_safe_path(path)
    if target_file.is_dir():
        raise HTTPException(status_code=400, detail="Path is an existing directory.")
    try:
        target_file.parent.mkdir(parents=True, exist_ok=True)
        size = 0
        with open(target_file, "wb") as f:
            while chunk := await file.read(65536):
                f.write(chunk)
                size += len(chunk)
        return {"message": "uploaded successfully", "path": str(target_file), "size": size}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))