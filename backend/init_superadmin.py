"""Initialize a superadmin user for testing"""
import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
import os
from dotenv import load_dotenv
from pathlib import Path
import bcrypt
import uuid

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

async def init_superadmin():
    mongo_url = os.environ['MONGO_URL']
    client = AsyncIOMotorClient(mongo_url)
    db = client[os.environ['DB_NAME']]
    
    # Check if superadmin exists
    existing = await db.users.find_one({"email": "admin@emailverifier.com"})
    
    if existing:
        print("✅ Superadmin already exists")
        return
    
    # Create superadmin
    password_hash = bcrypt.hashpw("admin123".encode(), bcrypt.gensalt()).decode()
    
    superadmin = {
        "id": str(uuid.uuid4()),
        "email": "admin@emailverifier.com",
        "password_hash": password_hash,
        "role": "superadmin",
        "credits": 10000,
        "api_key": None,
        "is_verified": True,
        "otp_code": None,
        "otp_expires": None,
        "created_at": "2025-01-01T00:00:00+00:00"
    }
    
    await db.users.insert_one(superadmin)
    print("✅ Superadmin created successfully")
    print("   Email: admin@emailverifier.com")
    print("   Password: admin123")
    
    client.close()

if __name__ == "__main__":
    asyncio.run(init_superadmin())
