import json
import os
from pathlib import Path
from fastapi import HTTPException, Security
from fastapi.security import APIKeyHeader
from dotenv import load_dotenv

load_dotenv()

CONFIG_PATH = Path("/app/config.json")
X_AGENT_KEY = APIKeyHeader(name="X-AGENT-KEY", auto_error=True)

def load_config():
    if CONFIG_PATH.is_file():
        with open(CONFIG_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    return {}

CONFIG = load_config()

def verify_api_key(api_key_header: str = Security(X_AGENT_KEY)):
    expected_key = CONFIG.get("security", {}).get("api_key") or os.getenv("AGENT_API_KEY")
    
    if not expected_key:
        raise HTTPException(status_code=500, detail="Server Error: Missing API Key Configuration")
        
    if api_key_header != expected_key:
        raise HTTPException(status_code=403, detail="Forbidden: Invalid API Key")
    
    return api_key_header