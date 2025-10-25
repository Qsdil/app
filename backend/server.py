from fastapi import FastAPI, APIRouter, HTTPException, Depends, File, UploadFile, BackgroundTasks, Header
from fastapi.responses import StreamingResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone, timedelta
from pathlib import Path
from dotenv import load_dotenv
import os
import logging
import uuid
import jwt
import bcrypt
import random
import string
import secrets
import io
import csv
import json
from rq import Queue
from redis import Redis
import asyncio
import razorpay
import hmac
import hashlib

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Redis and RQ setup
redis_conn = Redis(host='localhost', port=6379, db=0)
queue = Queue('email_tasks', connection=redis_conn)

# JWT Settings
JWT_SECRET = os.environ.get('JWT_SECRET', secrets.token_urlsafe(32))
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

# Email Settings
SMTP_EMAIL = os.environ.get('SMTP_EMAIL', 'sashadhagle@gmail.com')
SMTP_PASSWORD = os.environ.get('SMTP_PASSWORD', 'dibphfyezwffocsa')
SMTP_NAME = os.environ.get('SMTP_NAME', 'EmailVerifier')

# PayPal Settings
PAYPAL_MODE = os.environ.get('PAYPAL_MODE', 'sandbox')
PAYPAL_CLIENT_ID = os.environ.get('PAYPAL_CLIENT_ID', '')
PAYPAL_CLIENT_SECRET = os.environ.get('PAYPAL_CLIENT_SECRET', '')

# Razorpay Settings
RAZORPAY_KEY_ID = os.environ.get('RAZORPAY_KEY_ID', '')
RAZORPAY_KEY_SECRET = os.environ.get('RAZORPAY_KEY_SECRET', '')

# Initialize Razorpay client
razorpay_client = None
if RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET:
    razorpay_client = razorpay.Client(auth=(RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET))

app = FastAPI()
api_router = APIRouter(prefix="/api")

# Models
class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    password_hash: str
    role: str = "user"  # user, superadmin
    credits: int = 20  # First signup gets 20 credits
    api_key: Optional[str] = None
    is_verified: bool = False
    otp_code: Optional[str] = None
    otp_expires: Optional[datetime] = None
    use_proxy: bool = False  # Whether to use proxy for email verification
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserCreate(BaseModel):
    email: EmailStr
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class OTPVerify(BaseModel):
    email: EmailStr
    otp: str

class Transaction(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    type: str  # credit_purchase, refund
    amount: float
    credits: int
    status: str  # pending, completed, failed
    payment_provider: str  # paypal, btc, eth, xrp
    transaction_id: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Plan(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    price: float
    credits: int
    is_active: bool = True

class VerificationJob(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    type: str  # single, bulk
    status: str  # pending, processing, completed, failed, cancelled
    progress: int = 0
    total_count: int = 0
    input_data: Optional[str] = None
    result_data: Optional[List[Dict]] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    completed_at: Optional[datetime] = None

class FinderJob(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    type: str  # single, bulk
    status: str  # pending, processing, completed, failed, cancelled
    progress: int = 0
    total_count: int = 0
    input_data: Optional[str] = None
    result_data: Optional[List[Dict]] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    completed_at: Optional[datetime] = None

class LedgerEntry(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    email: str
    domain: str
    pattern: Optional[str] = None
    verified: bool
    is_free_mail: bool = False
    is_catch_all: bool = False
    provider: Optional[str] = None  # gsuite, outlook, yahoo, aol, zoho, custom
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class SEOSettings(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = "seo_config"
    meta_title: str = "Email Verifier & Finder - Verify & Find Emails Instantly"
    meta_description: str = "Professional email verification and finder tool. Verify email addresses, find email patterns, and ensure deliverability with our advanced verification system."
    meta_keywords: str = "email verifier, email finder, email validation, bulk email verification"
    og_image: str = ""
    og_url: str = ""
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class PaymentProvider(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    type: str  # fiat, crypto
    is_active: bool = True
    config: Dict[str, Any] = {}

class FinderCombination(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    pattern: str
    is_active: bool = True
    order: int = 0

# Helper Functions
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode(), hashed.encode())

def create_jwt_token(user_id: str, email: str) -> str:
    payload = {
        "user_id": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def decode_jwt_token(token: str) -> dict:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_current_user(authorization: str = Header(None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Not authenticated")
    token = authorization.split(" ")[1]
    payload = decode_jwt_token(token)
    user = await db.users.find_one({"id": payload["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user

async def get_superadmin(authorization: str = Header(None)) -> dict:
    user = await get_current_user(authorization)
    if user["role"] != "superadmin":
        raise HTTPException(status_code=403, detail="Superadmin access required")
    return user

def generate_otp() -> str:
    return ''.join(random.choices(string.digits, k=6))

def generate_api_key() -> str:
    return f"ev_{secrets.token_urlsafe(32)}"

async def send_email(to_email: str, subject: str, body: str):
    """Send email using Gmail SMTP"""
    import smtplib
    from email.mime.text import MIMEText
    from email.mime.multipart import MIMEMultipart
    
    try:
        msg = MIMEMultipart()
        msg['From'] = f"{SMTP_NAME} <{SMTP_EMAIL}>"
        msg['To'] = to_email
        msg['Subject'] = subject
        msg.attach(MIMEText(body, 'html'))
        
        server = smtplib.SMTP('smtp.gmail.com', 587)
        server.starttls()
        server.login(SMTP_EMAIL, SMTP_PASSWORD)
        server.send_message(msg)
        server.quit()
        return True
    except Exception as e:
        logging.error(f"Email sending failed: {str(e)}")
        return False

# Auth Routes
@api_router.post("/auth/signup")
async def signup(user_data: UserCreate, background_tasks: BackgroundTasks):
    existing = await db.users.find_one({"email": user_data.email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    otp = generate_otp()
    otp_expires = datetime.now(timezone.utc) + timedelta(minutes=10)
    
    user = User(
        email=user_data.email,
        password_hash=hash_password(user_data.password),
        otp_code=otp,
        otp_expires=otp_expires
    )
    
    doc = user.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    doc['otp_expires'] = doc['otp_expires'].isoformat()
    await db.users.insert_one(doc)
    
    # Send OTP email
    background_tasks.add_task(
        send_email,
        user_data.email,
        "Verify Your Email - OTP Code",
        f"""<html><body><h2>Welcome to EmailVerifier!</h2>
        <p>Your OTP code is: <strong>{otp}</strong></p>
        <p>This code expires in 10 minutes.</p></body></html>"""
    )
    
    return {"message": "User created. Please verify your email with the OTP sent.", "email": user_data.email}

@api_router.post("/auth/verify-otp")
async def verify_otp(otp_data: OTPVerify):
    user = await db.users.find_one({"email": otp_data.email}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if user.get('is_verified'):
        raise HTTPException(status_code=400, detail="Email already verified")
    
    if not user.get('otp_code') or user['otp_code'] != otp_data.otp:
        raise HTTPException(status_code=400, detail="Invalid OTP")
    
    otp_expires = datetime.fromisoformat(user['otp_expires'])
    if datetime.now(timezone.utc) > otp_expires:
        raise HTTPException(status_code=400, detail="OTP expired")
    
    await db.users.update_one(
        {"email": otp_data.email},
        {"$set": {"is_verified": True, "otp_code": None, "otp_expires": None}}
    )
    
    token = create_jwt_token(user['id'], user['email'])
    return {"message": "Email verified successfully", "token": token, "user": {"id": user['id'], "email": user['email'], "credits": user['credits'], "role": user['role']}}

@api_router.post("/auth/login")
async def login(login_data: UserLogin, background_tasks: BackgroundTasks):
    user = await db.users.find_one({"email": login_data.email}, {"_id": 0})
    if not user or not verify_password(login_data.password, user['password_hash']):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if not user.get('is_verified'):
        # Resend OTP
        otp = generate_otp()
        otp_expires = datetime.now(timezone.utc) + timedelta(minutes=10)
        await db.users.update_one(
            {"email": login_data.email},
            {"$set": {"otp_code": otp, "otp_expires": otp_expires.isoformat()}}
        )
        background_tasks.add_task(
            send_email,
            login_data.email,
            "Verify Your Email - OTP Code",
            f"""<html><body><h2>Verify Your Email</h2>
            <p>Your OTP code is: <strong>{otp}</strong></p>
            <p>This code expires in 10 minutes.</p></body></html>"""
        )
        return {"message": "Please verify your email first. OTP sent.", "requires_verification": True, "email": login_data.email}
    
    token = create_jwt_token(user['id'], user['email'])
    return {"token": token, "user": {"id": user['id'], "email": user['email'], "credits": user['credits'], "role": user['role']}}

@api_router.get("/auth/me")
async def get_me(user: dict = Depends(get_current_user)):
    return {"id": user['id'], "email": user['email'], "credits": user['credits'], "role": user['role'], "api_key": user.get('api_key'), "use_proxy": user.get('use_proxy', False)}

@api_router.post("/auth/generate-api-key")
async def generate_api_key_route(user: dict = Depends(get_current_user)):
    api_key = generate_api_key()
    await db.users.update_one({"id": user['id']}, {"$set": {"api_key": api_key}})
    return {"api_key": api_key}

@api_router.put("/auth/proxy-preference")
async def update_proxy_preference(use_proxy: bool, user: dict = Depends(get_current_user)):
    await db.users.update_one({"id": user['id']}, {"$set": {"use_proxy": use_proxy}})
    return {"message": "Proxy preference updated", "use_proxy": use_proxy}

# Plans Routes
@api_router.get("/plans")
async def get_plans():
    plans = await db.plans.find({"is_active": True}, {"_id": 0}).to_list(100)
    if not plans:
        # Initialize default plans
        default_plans = [
            {"id": str(uuid.uuid4()), "name": "Starter", "price": 5.0, "credits": 1000, "is_active": True},
            {"id": str(uuid.uuid4()), "name": "Professional", "price": 10.0, "credits": 1500, "is_active": True},
            {"id": str(uuid.uuid4()), "name": "Business", "price": 25.0, "credits": 5000, "is_active": True}
        ]
        await db.plans.insert_many(default_plans)
        plans = default_plans
    return plans

# Payment Routes
@api_router.post("/payments/create-order")
async def create_payment_order(plan_id: str, user: dict = Depends(get_current_user)):
    # Validate plan exists and is active
    plan = await db.plans.find_one({"id": plan_id, "is_active": True}, {"_id": 0})
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found or inactive")
    
    # Validate plan has valid price and credits
    if plan['price'] <= 0:
        raise HTTPException(status_code=400, detail="Invalid plan: price must be positive")
    if plan['credits'] <= 0:
        raise HTTPException(status_code=400, detail="Invalid plan: credits must be positive")
    
    # Transaction limit check (max $1000 per transaction)
    if plan['price'] > 1000:
        raise HTTPException(status_code=400, detail="Transaction amount exceeds limit ($1000 max)")
    
    # Create transaction record
    transaction = Transaction(
        user_id=user['id'],
        type="credit_purchase",
        amount=plan['price'],
        credits=plan['credits'],
        status="pending",
        payment_provider="paypal"
    )
    doc = transaction.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.transactions.insert_one(doc)
    
    logger.info(f"Payment order created: {transaction.id} for user {user['id']}")
    
    # For now, return order details - PayPal integration would be handled on frontend
    return {
        "order_id": transaction.id,
        "amount": plan['price'],
        "credits": plan['credits'],
        "payment_provider": "paypal"
    }

@api_router.post("/payments/complete")
async def complete_payment(order_id: str, transaction_id: str, user: dict = Depends(get_current_user)):
    # Validate inputs
    if not order_id or not transaction_id:
        raise HTTPException(status_code=400, detail="Order ID and transaction ID are required")
    
    transaction = await db.transactions.find_one({"id": order_id, "user_id": user['id']}, {"_id": 0})
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found or unauthorized")
    
    # Check if already processed (idempotency)
    if transaction['status'] == "completed":
        logger.warning(f"Duplicate payment completion attempt for transaction {order_id}")
        return {
            "message": "Payment already completed",
            "credits_added": transaction['credits'],
            "already_processed": True
        }
    
    if transaction['status'] not in ["pending"]:
        raise HTTPException(status_code=400, detail=f"Transaction in {transaction['status']} state, cannot complete")
    
    # Check for duplicate transaction_id
    existing_tx = await db.transactions.find_one({"transaction_id": transaction_id, "status": "completed"}, {"_id": 0})
    if existing_tx:
        raise HTTPException(status_code=400, detail="This payment ID has already been processed")
    
    # Validate credits amount
    if transaction['credits'] <= 0:
        raise HTTPException(status_code=400, detail="Invalid transaction: credits must be positive")
    
    try:
        # Update transaction status first
        result = await db.transactions.update_one(
            {"id": order_id, "status": "pending"},
            {"$set": {"status": "completed", "transaction_id": transaction_id}}
        )
        
        if result.modified_count == 0:
            raise HTTPException(status_code=409, detail="Transaction state changed, please retry")
        
        # Add credits to user atomically
        user_result = await db.users.update_one(
            {"id": user['id']},
            {"$inc": {"credits": transaction['credits']}}
        )
        
        if user_result.modified_count == 0:
            # Rollback transaction status
            await db.transactions.update_one(
                {"id": order_id},
                {"$set": {"status": "failed"}}
            )
            raise HTTPException(status_code=500, detail="Failed to add credits, transaction rolled back")
        
        logger.info(f"Payment completed: {order_id}, {transaction['credits']} credits added to user {user['id']}")
        
        return {
            "message": "Payment completed successfully",
            "credits_added": transaction['credits']
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Payment completion error for {order_id}: {str(e)}")
        # Mark transaction as failed
        await db.transactions.update_one(
            {"id": order_id},
            {"$set": {"status": "failed"}}
        )
        raise HTTPException(status_code=500, detail="Payment processing failed")

# Razorpay Payment Routes
class RazorpayVerifyPayment(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str
    order_id: str  # Our transaction ID

@api_router.post("/payments/razorpay/create-order")
async def create_razorpay_order(plan_id: str, user: dict = Depends(get_current_user)):
    if not razorpay_client:
        raise HTTPException(status_code=503, detail="Razorpay is not configured")
    
    # Validate plan exists and is active
    plan = await db.plans.find_one({"id": plan_id, "is_active": True}, {"_id": 0})
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found or inactive")
    
    # Validate plan has valid price and credits
    if plan['price'] <= 0:
        raise HTTPException(status_code=400, detail="Invalid plan: price must be positive")
    if plan['credits'] <= 0:
        raise HTTPException(status_code=400, detail="Invalid plan: credits must be positive")
    
    # Transaction limit check (max ₹75,000 per transaction ≈ $1000)
    if plan['price'] > 75000:
        raise HTTPException(status_code=400, detail="Transaction amount exceeds limit (₹75,000 max)")
    
    # Create transaction record
    transaction = Transaction(
        user_id=user['id'],
        type="credit_purchase",
        amount=plan['price'],
        credits=plan['credits'],
        status="pending",
        payment_provider="razorpay"
    )
    doc = transaction.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.transactions.insert_one(doc)
    
    # Create Razorpay order (amount in paise)
    amount_in_paise = int(plan['price'] * 100)
    
    # Validate amount
    if amount_in_paise <= 0:
        await db.transactions.update_one({"id": transaction.id}, {"$set": {"status": "failed"}})
        raise HTTPException(status_code=400, detail="Invalid amount")
    
    try:
        razorpay_order = razorpay_client.order.create({
            "amount": amount_in_paise,
            "currency": "INR",
            "receipt": transaction.id,
            "payment_capture": 1
        })
        
        # Update transaction with razorpay order id
        await db.transactions.update_one(
            {"id": transaction.id},
            {"$set": {"razorpay_order_id": razorpay_order['id']}}
        )
        
        logger.info(f"Razorpay order created: {razorpay_order['id']} for user {user['id']}")
        
        return {
            "order_id": transaction.id,
            "razorpay_order_id": razorpay_order['id'],
            "amount": plan['price'],
            "amount_in_paise": amount_in_paise,
            "credits": plan['credits'],
            "currency": "INR",
            "key_id": RAZORPAY_KEY_ID
        }
    except Exception as e:
        # Mark transaction as failed
        await db.transactions.update_one(
            {"id": transaction.id},
            {"$set": {"status": "failed"}}
        )
        logger.error(f"Razorpay order creation failed: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to create payment order")

@api_router.post("/payments/razorpay/verify")
async def verify_razorpay_payment(payment_data: RazorpayVerifyPayment, user: dict = Depends(get_current_user)):
    if not razorpay_client:
        raise HTTPException(status_code=503, detail="Razorpay is not configured")
    
    # Validate inputs
    if not payment_data.razorpay_order_id or not payment_data.razorpay_payment_id or not payment_data.razorpay_signature:
        raise HTTPException(status_code=400, detail="Missing payment verification data")
    
    # Get transaction
    transaction = await db.transactions.find_one(
        {"id": payment_data.order_id, "user_id": user['id']},
        {"_id": 0}
    )
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found or unauthorized")
    
    # Check if already processed (idempotency)
    if transaction['status'] == "completed":
        logger.warning(f"Duplicate Razorpay payment verification for transaction {payment_data.order_id}")
        return {
            "message": "Payment already verified and completed",
            "credits_added": transaction['credits'],
            "payment_id": transaction.get('transaction_id', payment_data.razorpay_payment_id),
            "already_processed": True
        }
    
    if transaction['status'] not in ["pending"]:
        raise HTTPException(status_code=400, detail=f"Transaction in {transaction['status']} state, cannot verify")
    
    # Check for duplicate payment_id
    existing_tx = await db.transactions.find_one(
        {"transaction_id": payment_data.razorpay_payment_id, "status": "completed"},
        {"_id": 0}
    )
    if existing_tx:
        raise HTTPException(status_code=400, detail="This payment ID has already been processed")
    
    # Verify signature
    try:
        generated_signature = hmac.new(
            RAZORPAY_KEY_SECRET.encode(),
            f"{payment_data.razorpay_order_id}|{payment_data.razorpay_payment_id}".encode(),
            hashlib.sha256
        ).hexdigest()
        
        if generated_signature != payment_data.razorpay_signature:
            # Mark as failed
            await db.transactions.update_one(
                {"id": payment_data.order_id},
                {"$set": {"status": "failed"}}
            )
            logger.warning(f"Invalid Razorpay signature for transaction {payment_data.order_id}")
            raise HTTPException(status_code=400, detail="Invalid payment signature")
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Signature verification error: {str(e)}")
        raise HTTPException(status_code=500, detail="Payment verification failed")
    
    # Validate credits amount
    if transaction['credits'] <= 0:
        await db.transactions.update_one(
            {"id": payment_data.order_id},
            {"$set": {"status": "failed"}}
        )
        raise HTTPException(status_code=400, detail="Invalid transaction: credits must be positive")
    
    try:
        # Update transaction status first with all payment details
        result = await db.transactions.update_one(
            {"id": payment_data.order_id, "status": "pending"},
            {"$set": {
                "status": "completed",
                "transaction_id": payment_data.razorpay_payment_id,
                "razorpay_order_id": payment_data.razorpay_order_id
            }}
        )
        
        if result.modified_count == 0:
            raise HTTPException(status_code=409, detail="Transaction state changed, please retry")
        
        # Add credits to user atomically
        user_result = await db.users.update_one(
            {"id": user['id']},
            {"$inc": {"credits": transaction['credits']}}
        )
        
        if user_result.modified_count == 0:
            # Rollback transaction status
            await db.transactions.update_one(
                {"id": payment_data.order_id},
                {"$set": {"status": "failed"}}
            )
            logger.error(f"Failed to add credits for transaction {payment_data.order_id}")
            raise HTTPException(status_code=500, detail="Failed to add credits, transaction rolled back")
        
        logger.info(f"Razorpay payment verified: {payment_data.razorpay_payment_id}, {transaction['credits']} credits added to user {user['id']}")
        
        return {
            "message": "Payment verified successfully",
            "credits_added": transaction['credits'],
            "payment_id": payment_data.razorpay_payment_id
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Payment verification error for {payment_data.order_id}: {str(e)}")
        # Mark transaction as failed
        await db.transactions.update_one(
            {"id": payment_data.order_id},
            {"$set": {"status": "failed"}}
        )
        raise HTTPException(status_code=500, detail="Payment verification failed")

# Single Email Verifier
@api_router.post("/verify/single")
async def verify_single_email(email: str, user: dict = Depends(get_current_user)):
    # Validate email input
    if not email or not email.strip():
        raise HTTPException(status_code=400, detail="Email address is required")
    
    email = email.strip()
    
    # Check user has sufficient credits
    current_user = await db.users.find_one({"id": user['id']}, {"_id": 0, "credits": 1})
    if not current_user or current_user.get('credits', 0) < 1:
        raise HTTPException(
            status_code=402,
            detail="Insufficient credits. You need at least 1 credit to verify an email."
        )
    
    # Import verification logic
    from email_verifier import verify_email_address
    
    use_proxy = user.get('use_proxy', False)
    
    try:
        result = await verify_email_address(email, use_proxy=use_proxy)
        
        # Deduct credit atomically with validation
        deduct_result = await db.users.update_one(
            {"id": user['id'], "credits": {"$gte": 1}},
            {"$inc": {"credits": -1}}
        )
        
        if deduct_result.modified_count == 0:
            raise HTTPException(
                status_code=402,
                detail="Insufficient credits or credit update failed"
            )
        
        # Save to ledger
        ledger_entry = LedgerEntry(
            user_id=user['id'],
            email=email,
            domain=email.split('@')[1] if '@' in email else '',
            verified=result['status'] == 'valid',
            is_free_mail=result.get('is_free_mail', False),
            is_catch_all=result.get('is_catch_all', False),
            provider=result.get('provider')
        )
        doc = ledger_entry.model_dump()
        doc['created_at'] = doc['created_at'].isoformat()
        await db.ledger.insert_one(doc)
        
        logger.info(f"Single verification completed for user {user['id']}, email {email}")
        
        return result
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Email verification error for {email}: {str(e)}")
        raise HTTPException(status_code=500, detail="Email verification failed")

# Bulk Email Verifier
@api_router.post("/verify/bulk")
async def verify_bulk_emails(file: UploadFile = File(...), user: dict = Depends(get_current_user)):
    try:
        content = await file.read()
        csv_data = content.decode('utf-8')
        reader = list(csv.DictReader(io.StringIO(csv_data)))
    except Exception as e:
        logger.error(f"CSV parsing error: {str(e)}")
        raise HTTPException(status_code=400, detail="Invalid CSV file format")
    
    if not reader:
        raise HTTPException(status_code=400, detail="Empty CSV file")
    
    if len(reader) > 1000:
        raise HTTPException(status_code=400, detail="Maximum 1000 emails per upload")
    
    # Validate minimum entries
    if len(reader) < 1:
        raise HTTPException(status_code=400, detail="CSV must contain at least 1 email")
    
    # Check user has sufficient credits
    current_user = await db.users.find_one({"id": user['id']}, {"_id": 0, "credits": 1})
    user_credits = current_user.get('credits', 0) if current_user else 0
    
    if user_credits < len(reader):
        raise HTTPException(
            status_code=402,
            detail=f"Insufficient credits. You need {len(reader)} credits but have {user_credits}."
        )
    
    # Reserve credits by deducting upfront (will be returned if job fails)
    reserve_result = await db.users.update_one(
        {"id": user['id'], "credits": {"$gte": len(reader)}},
        {"$inc": {"credits": -len(reader)}}
    )
    
    if reserve_result.modified_count == 0:
        raise HTTPException(
            status_code=402,
            detail="Insufficient credits or credit reservation failed"
        )
    
    try:
        # Create job
        job = VerificationJob(
            user_id=user['id'],
            type="bulk",
            status="pending",
            total_count=len(reader),
            input_data=csv_data
        )
        doc = job.model_dump()
        doc['created_at'] = doc['created_at'].isoformat()
        doc['credits_reserved'] = len(reader)  # Track reserved credits
        await db.verification_jobs.insert_one(doc)
        
        # Queue job for processing
        queue.enqueue('worker.process_verification_job', job.id)
        
        logger.info(f"Bulk verification job created: {job.id} for user {user['id']}, {len(reader)} emails")
        
        return {
            "job_id": job.id,
            "status": "pending",
            "total_count": len(reader),
            "credits_reserved": len(reader)
        }
        
    except Exception as e:
        # Refund reserved credits if job creation failed
        await db.users.update_one(
            {"id": user['id']},
            {"$inc": {"credits": len(reader)}}
        )
        logger.error(f"Bulk verification job creation failed: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to create verification job")

@api_router.get("/verify/job/{job_id}")
async def get_verification_job(job_id: str, user: dict = Depends(get_current_user)):
    job = await db.verification_jobs.find_one({"id": job_id, "user_id": user['id']}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job

@api_router.post("/verify/job/{job_id}/cancel")
async def cancel_verification_job(job_id: str, user: dict = Depends(get_current_user)):
    """Cancel a pending or processing verification job and refund credits"""
    job = await db.verification_jobs.find_one({"id": job_id, "user_id": user['id']}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    # Only allow cancellation of pending or processing jobs
    if job['status'] not in ['pending', 'processing']:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot cancel job with status: {job['status']}"
        )
    
    # Update job status
    await db.verification_jobs.update_one(
        {"id": job_id},
        {"$set": {"status": "cancelled"}}
    )
    
    # Refund reserved credits if they exist
    credits_to_refund = job.get('credits_reserved', 0)
    if credits_to_refund > 0:
        await db.users.update_one(
            {"id": user['id']},
            {"$inc": {"credits": credits_to_refund}}
        )
        logger.info(f"Job {job_id} cancelled, refunded {credits_to_refund} credits to user {user['id']}")
        return {
            "message": "Job cancelled successfully",
            "credits_refunded": credits_to_refund
        }
    
    return {"message": "Job cancelled successfully"}

@api_router.get("/verify/job/{job_id}/download")
async def download_verification_results(job_id: str, filter_type: str = "all", user: dict = Depends(get_current_user)):
    job = await db.verification_jobs.find_one({"id": job_id, "user_id": user['id']}, {"_id": 0})
    if not job or job['status'] != 'completed':
        raise HTTPException(status_code=404, detail="Job not found or not completed")
    
    results = job.get('result_data', [])
    
    if filter_type == "valid":
        filtered = [r for r in results if r['status'] == 'valid']
    elif filter_type == "risky":
        filtered = [r for r in results if r['status'] == 'risky']
    elif filter_type == "risky_invalid":
        filtered = [r for r in results if r['status'] in ('risky', 'invalid')]
    else:
        filtered = results
    
    output = io.StringIO()
    if filtered:
        writer = csv.DictWriter(output, fieldnames=filtered[0].keys())
        writer.writeheader()
        writer.writerows(filtered)
    
    output.seek(0)
    return StreamingResponse(
        io.BytesIO(output.getvalue().encode()),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=verified-{filter_type}-{job_id}.csv"}
    )

# Single Email Finder
@api_router.post("/finder/single")
async def find_single_email(first_name: str, last_name: str, domain: str, user: dict = Depends(get_current_user)):
    # Validate inputs
    if not first_name or not first_name.strip():
        raise HTTPException(status_code=400, detail="First name is required")
    if not last_name or not last_name.strip():
        raise HTTPException(status_code=400, detail="Last name is required")
    if not domain or not domain.strip():
        raise HTTPException(status_code=400, detail="Domain is required")
    
    first_name = first_name.strip()
    last_name = last_name.strip()
    domain = domain.strip()
    
    # Check user has sufficient credits (finder can use multiple credits)
    current_user = await db.users.find_one({"id": user['id']}, {"_id": 0, "credits": 1})
    if not current_user or current_user.get('credits', 0) < 1:
        raise HTTPException(
            status_code=402,
            detail="Insufficient credits. Email finder requires at least 1 credit."
        )
    
    from email_finder import find_email
    
    use_proxy = user.get('use_proxy', False)
    
    try:
        result = await find_email(first_name, last_name, domain, use_proxy=use_proxy)
        
        # Deduct credits based on attempts atomically
        credits_used = max(1, result.get('attempts', 1))  # Minimum 1 credit
        
        # Validate user still has enough credits
        deduct_result = await db.users.update_one(
            {"id": user['id'], "credits": {"$gte": credits_used}},
            {"$inc": {"credits": -credits_used}}
        )
        
        if deduct_result.modified_count == 0:
            raise HTTPException(
                status_code=402,
                detail=f"Insufficient credits. This search used {credits_used} credits."
            )
        
        # Save successful pattern
        if result.get('found'):
            await db.ledger.insert_one({
                "id": str(uuid.uuid4()),
                "user_id": user['id'],
                "email": result['email'],
                "domain": domain,
                "pattern": result['pattern'],
                "verified": True,
                "is_free_mail": result.get('is_free_mail', False),
                "is_catch_all": result.get('is_catch_all', False),
                "provider": result.get('provider'),
                "created_at": datetime.now(timezone.utc).isoformat()
            })
        
        logger.info(f"Email finder completed for user {user['id']}, used {credits_used} credits")
        
        return result
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Email finder error: {str(e)}")
        raise HTTPException(status_code=500, detail="Email finder failed")

# Bulk Email Finder
@api_router.post("/finder/bulk")
async def find_bulk_emails(file: UploadFile = File(...), user: dict = Depends(get_current_user)):
    try:
        content = await file.read()
        csv_data = content.decode('utf-8')
        reader = list(csv.DictReader(io.StringIO(csv_data)))
    except Exception as e:
        logger.error(f"CSV parsing error: {str(e)}")
        raise HTTPException(status_code=400, detail="Invalid CSV file format")
    
    if not reader:
        raise HTTPException(status_code=400, detail="Empty CSV file")
    
    if len(reader) > 1000:
        raise HTTPException(status_code=400, detail="Maximum 1000 records per upload")
    
    if len(reader) < 1:
        raise HTTPException(status_code=400, detail="CSV must contain at least 1 record")
    
    # Email finder can use multiple credits per entry (up to 7 attempts)
    # Reserve minimum credits (1 per entry), actual usage tracked during processing
    min_credits_needed = len(reader)
    max_credits_needed = len(reader) * 7  # Maximum if all attempts are used
    
    # Check user has sufficient credits for minimum
    current_user = await db.users.find_one({"id": user['id']}, {"_id": 0, "credits": 1})
    user_credits = current_user.get('credits', 0) if current_user else 0
    
    if user_credits < min_credits_needed:
        raise HTTPException(
            status_code=402,
            detail=f"Insufficient credits. You need at least {min_credits_needed} credits but have {user_credits}. Note: Email finder may use up to {max_credits_needed} credits."
        )
    
    # Reserve estimated credits (average 3 attempts per email)
    estimated_credits = len(reader) * 3
    credits_to_reserve = min(estimated_credits, user_credits)
    
    reserve_result = await db.users.update_one(
        {"id": user['id'], "credits": {"$gte": credits_to_reserve}},
        {"$inc": {"credits": -credits_to_reserve}}
    )
    
    if reserve_result.modified_count == 0:
        raise HTTPException(
            status_code=402,
            detail="Insufficient credits or credit reservation failed"
        )
    
    try:
        # Create job
        job = FinderJob(
            user_id=user['id'],
            type="bulk",
            status="pending",
            total_count=len(reader),
            input_data=csv_data
        )
        doc = job.model_dump()
        doc['created_at'] = doc['created_at'].isoformat()
        doc['credits_reserved'] = credits_to_reserve
        await db.finder_jobs.insert_one(doc)
        
        # Queue job
        queue.enqueue('worker.process_finder_job', job.id)
        
        logger.info(f"Bulk finder job created: {job.id} for user {user['id']}, {len(reader)} records, {credits_to_reserve} credits reserved")
        
        return {
            "job_id": job.id,
            "status": "pending",
            "total_count": len(reader),
            "credits_reserved": credits_to_reserve,
            "estimated_credits": estimated_credits,
            "max_credits": max_credits_needed
        }
        
    except Exception as e:
        # Refund reserved credits if job creation failed
        await db.users.update_one(
            {"id": user['id']},
            {"$inc": {"credits": credits_to_reserve}}
        )
        logger.error(f"Bulk finder job creation failed: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to create finder job")

@api_router.get("/finder/job/{job_id}")
async def get_finder_job(job_id: str, user: dict = Depends(get_current_user)):
    job = await db.finder_jobs.find_one({"id": job_id, "user_id": user['id']}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job

@api_router.post("/finder/job/{job_id}/cancel")
async def cancel_finder_job(job_id: str, user: dict = Depends(get_current_user)):
    """Cancel a pending or processing finder job and refund remaining credits"""
    job = await db.finder_jobs.find_one({"id": job_id, "user_id": user['id']}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    # Only allow cancellation of pending or processing jobs
    if job['status'] not in ['pending', 'processing']:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot cancel job with status: {job['status']}"
        )
    
    # Update job status
    await db.finder_jobs.update_one(
        {"id": job_id},
        {"$set": {"status": "cancelled"}}
    )
    
    # Calculate credits to refund
    credits_reserved = job.get('credits_reserved', 0)
    # If job was processing, we might have already used some credits
    # For simplicity, refund all reserved credits if job is cancelled early
    if credits_reserved > 0:
        await db.users.update_one(
            {"id": user['id']},
            {"$inc": {"credits": credits_reserved}}
        )
        logger.info(f"Finder job {job_id} cancelled, refunded {credits_reserved} credits to user {user['id']}")
        return {
            "message": "Job cancelled successfully",
            "credits_refunded": credits_reserved
        }
    
    return {"message": "Job cancelled successfully"}

@api_router.get("/finder/job/{job_id}/download")
async def download_finder_results(job_id: str, user: dict = Depends(get_current_user)):
    job = await db.finder_jobs.find_one({"id": job_id, "user_id": user['id']}, {"_id": 0})
    if not job or job['status'] != 'completed':
        raise HTTPException(status_code=404, detail="Job not found or not completed")
    
    results = job.get('result_data', [])
    
    output = io.StringIO()
    if results:
        writer = csv.DictWriter(output, fieldnames=results[0].keys())
        writer.writeheader()
        writer.writerows(results)
    
    output.seek(0)
    return StreamingResponse(
        io.BytesIO(output.getvalue().encode()),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=found-emails-{job_id}.csv"}
    )

# Template Downloads
@api_router.get("/templates/verifier")
async def download_verifier_template():
    template = "email\ntest@example.com\nuser@domain.com\n"
    return StreamingResponse(
        io.BytesIO(template.encode()),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=verifier-template.csv"}
    )

@api_router.get("/templates/finder")
async def download_finder_template():
    template = "first_name,last_name,domain\nJohn,Doe,example.com\nJane,Smith,company.com\n"
    return StreamingResponse(
        io.BytesIO(template.encode()),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=finder-template.csv"}
    )

# SuperAdmin Routes
@api_router.get("/admin/seo")
async def get_seo_settings(user: dict = Depends(get_superadmin)):
    settings = await db.seo_settings.find_one({"id": "seo_config"}, {"_id": 0})
    if not settings:
        default_settings = SEOSettings().model_dump()
        default_settings['updated_at'] = default_settings['updated_at'].isoformat()
        await db.seo_settings.insert_one(default_settings)
        return default_settings
    return settings

@api_router.put("/admin/seo")
async def update_seo_settings(settings: SEOSettings, user: dict = Depends(get_superadmin)):
    doc = settings.model_dump()
    doc['updated_at'] = datetime.now(timezone.utc).isoformat()
    await db.seo_settings.update_one(
        {"id": "seo_config"},
        {"$set": doc},
        upsert=True
    )
    return {"message": "SEO settings updated successfully"}

@api_router.get("/admin/plans")
async def admin_get_plans(user: dict = Depends(get_superadmin)):
    plans = await db.plans.find({}, {"_id": 0}).to_list(100)
    return plans

@api_router.post("/admin/plans")
async def admin_create_plan(plan: Plan, user: dict = Depends(get_superadmin)):
    # Validate plan data
    if plan.price <= 0:
        raise HTTPException(status_code=400, detail="Plan price must be positive")
    if plan.credits <= 0:
        raise HTTPException(status_code=400, detail="Plan credits must be positive")
    if plan.price > 100000:
        raise HTTPException(status_code=400, detail="Plan price too high (max $100,000)")
    if plan.credits > 10000000:
        raise HTTPException(status_code=400, detail="Plan credits too high (max 10M)")
    if not plan.name or not plan.name.strip():
        raise HTTPException(status_code=400, detail="Plan name is required")
    
    # Check for duplicate plan name
    existing = await db.plans.find_one({"name": plan.name}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail=f"Plan with name '{plan.name}' already exists")
    
    doc = plan.model_dump()
    await db.plans.insert_one(doc)
    logger.info(f"Plan created by admin {user['id']}: {plan.name}")
    return {"message": "Plan created successfully", "plan_id": plan.id}

@api_router.put("/admin/plans/{plan_id}")
async def admin_update_plan(plan_id: str, plan: Plan, user: dict = Depends(get_superadmin)):
    # Validate plan exists
    existing = await db.plans.find_one({"id": plan_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Plan not found")
    
    # Validate plan data
    if plan.price <= 0:
        raise HTTPException(status_code=400, detail="Plan price must be positive")
    if plan.credits <= 0:
        raise HTTPException(status_code=400, detail="Plan credits must be positive")
    if plan.price > 100000:
        raise HTTPException(status_code=400, detail="Plan price too high (max $100,000)")
    if plan.credits > 10000000:
        raise HTTPException(status_code=400, detail="Plan credits too high (max 10M)")
    if not plan.name or not plan.name.strip():
        raise HTTPException(status_code=400, detail="Plan name is required")
    
    doc = plan.model_dump()
    await db.plans.update_one({"id": plan_id}, {"$set": doc})
    logger.info(f"Plan updated by admin {user['id']}: {plan_id}")
    return {"message": "Plan updated successfully"}

@api_router.delete("/admin/plans/{plan_id}")
async def admin_delete_plan(plan_id: str, user: dict = Depends(get_superadmin)):
    # Check if plan has pending transactions
    pending_tx = await db.transactions.find_one({"plan_id": plan_id, "status": "pending"}, {"_id": 0})
    if pending_tx:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete plan with pending transactions. Deactivate instead."
        )
    
    result = await db.plans.delete_one({"id": plan_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Plan not found")
    
    logger.info(f"Plan deleted by admin {user['id']}: {plan_id}")
    return {"message": "Plan deleted successfully"}

@api_router.get("/admin/payment-providers")
async def get_payment_providers(user: dict = Depends(get_superadmin)):
    providers = await db.payment_providers.find({}, {"_id": 0}).to_list(100)
    if not providers:
        # Initialize default providers
        default_providers = [
            {"id": str(uuid.uuid4()), "name": "PayPal", "type": "fiat", "is_active": True, "config": {}},
            {"id": str(uuid.uuid4()), "name": "Bitcoin", "type": "crypto", "is_active": True, "config": {}},
            {"id": str(uuid.uuid4()), "name": "Ethereum", "type": "crypto", "is_active": True, "config": {}},
            {"id": str(uuid.uuid4()), "name": "XRP", "type": "crypto", "is_active": True, "config": {}}
        ]
        await db.payment_providers.insert_many(default_providers)
        providers = default_providers
    return providers

@api_router.post("/admin/payment-providers")
async def add_payment_provider(provider: PaymentProvider, user: dict = Depends(get_superadmin)):
    doc = provider.model_dump()
    await db.payment_providers.insert_one(doc)
    return {"message": "Payment provider added successfully"}

@api_router.get("/admin/finder-combinations")
async def get_finder_combinations(user: dict = Depends(get_superadmin)):
    combinations = await db.finder_combinations.find({}, {"_id": 0}).sort("order", 1).to_list(100)
    if not combinations:
        # Initialize default combinations
        default_combinations = [
            {"id": str(uuid.uuid4()), "pattern": "first.last@domain", "is_active": True, "order": 1},
            {"id": str(uuid.uuid4()), "pattern": "first@domain", "is_active": True, "order": 2},
            {"id": str(uuid.uuid4()), "pattern": "last@domain", "is_active": True, "order": 3},
            {"id": str(uuid.uuid4()), "pattern": "flast@domain", "is_active": True, "order": 4},
            {"id": str(uuid.uuid4()), "pattern": "lfirst@domain", "is_active": True, "order": 5},
            {"id": str(uuid.uuid4()), "pattern": "f.last@domain", "is_active": True, "order": 6},
            {"id": str(uuid.uuid4()), "pattern": "l.first@domain", "is_active": True, "order": 7}
        ]
        await db.finder_combinations.insert_many(default_combinations)
        combinations = default_combinations
    return combinations

@api_router.post("/admin/finder-combinations")
async def add_finder_combination(combination: FinderCombination, user: dict = Depends(get_superadmin)):
    doc = combination.model_dump()
    await db.finder_combinations.insert_one(doc)
    return {"message": "Finder combination added successfully"}

@api_router.put("/admin/finder-combinations/{combo_id}")
async def update_finder_combination(combo_id: str, combination: FinderCombination, user: dict = Depends(get_superadmin)):
    doc = combination.model_dump()
    await db.finder_combinations.update_one({"id": combo_id}, {"$set": doc})
    return {"message": "Finder combination updated successfully"}

@api_router.get("/admin/stats")
async def get_admin_stats(user: dict = Depends(get_superadmin)):
    total_users = await db.users.count_documents({})
    total_verifications = await db.verification_jobs.count_documents({})
    total_findings = await db.finder_jobs.count_documents({})
    total_revenue = await db.transactions.aggregate([
        {"$match": {"status": "completed"}},
        {"$group": {"_id": None, "total": {"$sum": "$amount"}}}
    ]).to_list(1)
    
    revenue = total_revenue[0]['total'] if total_revenue else 0
    
    return {
        "total_users": total_users,
        "total_verifications": total_verifications,
        "total_findings": total_findings,
        "total_revenue": revenue
    }

# User History
@api_router.get("/user/history")
async def get_user_history(user: dict = Depends(get_current_user)):
    verifications = await db.verification_jobs.find({"user_id": user['id']}, {"_id": 0}).sort("created_at", -1).limit(50).to_list(50)
    findings = await db.finder_jobs.find({"user_id": user['id']}, {"_id": 0}).sort("created_at", -1).limit(50).to_list(50)
    transactions = await db.transactions.find({"user_id": user['id']}, {"_id": 0}).sort("created_at", -1).limit(50).to_list(50)
    
    return {
        "verifications": verifications,
        "findings": findings,
        "transactions": transactions
    }

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
