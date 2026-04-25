from fastapi import APIRouter, Depends, File, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from app.core.config import verify_api_key
from app.services import file_manager

router = APIRouter()

class WriteFileRequest(BaseModel):
    content: str

class RenameRequest(BaseModel):
    new_name: str

@router.get("/list", dependencies=[Depends(verify_api_key)])
def list_files_endpoint(path: str = "/opt"):
    return file_manager.get_files_list(path)

@router.get("/read", dependencies=[Depends(verify_api_key)])
def read_file_endpoint(path: str):
    return file_manager.read_file_content(path)

@router.post("/write", dependencies=[Depends(verify_api_key)])
def write_file_endpoint(path: str, payload: WriteFileRequest):
    return file_manager.write_file_content(path, payload.content)

@router.post("/mkdir", dependencies=[Depends(verify_api_key)])
def create_directory_endpoint(path: str):
    return file_manager.create_directory(path)

@router.delete("/delete", dependencies=[Depends(verify_api_key)])
def delete_item_endpoint(path: str):
    return file_manager.delete_item(path)

@router.put("/rename", dependencies=[Depends(verify_api_key)])
def rename_item_endpoint(path: str, payload: RenameRequest):
    return file_manager.rename_item(path, payload.new_name)

@router.get("/download", dependencies=[Depends(verify_api_key)])
def download_file_endpoint(path: str):
    target_file = file_manager.get_download_path(path)
    return StreamingResponse(
        file_manager.iter_file_chunks(target_file),
        media_type="application/octet-stream",
        headers={"Content-Disposition": f'attachment; filename="{target_file.name}"'},
    )

@router.post("/upload", dependencies=[Depends(verify_api_key)])
async def upload_file_endpoint(path: str, file: UploadFile = File(...)):
    return await file_manager.save_uploaded_file(path, file)