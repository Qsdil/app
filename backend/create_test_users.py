"""Create test users with verified emails"""
import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
import os
from dotenv import load_dotenv
from pathlib import Path
import bcrypt
import uuid

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

async def create_test_users():
    mongo_url = os.environ['MONGO_URL']
    client = AsyncIOMotorClient(mongo_url)
    db = client[os.environ['DB_NAME']]
    
    test_users = [
        {
            "email": "user1@test.com",
            "password": "test123",
            "role": "user",
            "credits": 100
        },
        {
            "email": "user2@test.com",
            "password": "test123",
            "role": "user",
            "credits": 50
        },
        {
            "email": "premium@test.com",
            "password": "test123",
            "role": "user",
            "credits": 500
        }
    ]
    
    print("\n" + "="*60)
    print("Creating Test Users")
    print("="*60 + "\n")
    
    for user_data in test_users:
        # Check if user exists
        existing = await db.users.find_one({"email": user_data["email"]})
        
        if existing:
            print(f"⚠️  User {user_data['email']} already exists")
            continue
        
        # Create user
        password_hash = bcrypt.hashpw(user_data["password"].encode(), bcrypt.gensalt()).decode()
        
        user = {
            "id": str(uuid.uuid4()),
            "email": user_data["email"],
            "password_hash": password_hash,
            "role": user_data["role"],
            "credits": user_data["credits"],
            "api_key": None,
            "is_verified": True,  # Already verified
            "otp_code": None,
            "otp_expires": None,
            "created_at": "2025-01-01T00:00:00+00:00"
        }
        
        await db.users.insert_one(user)
        print(f"✅ Created: {user_data['email']}")
        print(f"   Password: {user_data['password']}")
        print(f"   Credits: {user_data['credits']}")
        print()
    
    # Show superadmin too
    print("="*60)
    print("Super Admin Account")
    print("="*60)
    print("✅ Email: admin@emailverifier.com")
    print("   Password: admin123")
    print("   Credits: 10,000")
    print("   Role: superadmin")
    print("\n" + "="*60 + "\n")
    
    client.close()

if __name__ == "__main__":
    asyncio.run(create_test_users())
