"""RQ Worker for processing email verification and finder jobs"""
import asyncio
import csv
import io
import uuid
from motor.motor_asyncio import AsyncIOMotorClient
import os
from dotenv import load_dotenv
from pathlib import Path
from datetime import datetime, timezone
import logging

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

logger = logging.getLogger(__name__)

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

async def process_verification_job_async(job_id: str):
    """Process bulk email verification job"""
    from email_verifier import verify_email_address
    
    job = await db.verification_jobs.find_one({"id": job_id}, {"_id": 0})
    if not job:
        logger.error(f"Job {job_id} not found")
        return
    
    # Check if job was cancelled
    if job['status'] == 'cancelled':
        logger.info(f"Job {job_id} is cancelled, skipping processing")
        return
    
    # Get user's proxy preference
    user = await db.users.find_one({"id": job['user_id']}, {"_id": 0})
    use_proxy = user.get('use_proxy', False) if user else False
    
    # Update status to processing
    await db.verification_jobs.update_one(
        {"id": job_id},
        {"$set": {"status": "processing"}}
    )
    
    try:
        # Parse input CSV
        csv_data = job['input_data']
        reader = list(csv.DictReader(io.StringIO(csv_data)))
        
        # Find email field
        email_field = next((f for f in reader[0].keys() if f.lower().strip() == 'email'), None)
        if not email_field:
            raise ValueError("No 'email' field found in CSV")
        
        results = []
        total = len(reader)
        credits_reserved = job.get('credits_reserved', total)
        
        for i, row in enumerate(reader, start=1):
            # Check if job was cancelled during processing
            current_job = await db.verification_jobs.find_one({"id": job_id}, {"_id": 0, "status": 1})
            if current_job and current_job.get('status') == 'cancelled':
                logger.info(f"Job {job_id} cancelled during processing")
                # Don't refund here - already refunded when cancelled
                return
            
            email = (row.get(email_field) or '').strip()
            
            if not email:
                result = {
                    **row,
                    "status": "invalid",
                    "reason": "empty_email",
                    "is_free_mail": False,
                    "is_catch_all": False,
                    "provider": None
                }
            else:
                verification = await verify_email_address(email, use_proxy=use_proxy)
                result = {**row, **verification}
            
            results.append(result)
            
            # Update progress
            progress = int((i / total) * 100)
            await db.verification_jobs.update_one(
                {"id": job_id},
                {"$set": {"progress": progress}}
            )
            
            # Save to ledger
            if email:
                await db.ledger.insert_one({
                    "id": str(uuid.uuid4()),
                    "user_id": job['user_id'],
                    "email": email,
                    "domain": email.split('@')[1] if '@' in email else '',
                    "verified": result['status'] == 'valid',
                    "is_free_mail": result.get('is_free_mail', False),
                    "is_catch_all": result.get('is_catch_all', False),
                    "provider": result.get('provider'),
                    "created_at": datetime.now(timezone.utc).isoformat()
                })
        
        # Credits were already deducted upfront (reserved)
        # No need to deduct again - the reservation is the payment
        
        # Update job with results
        await db.verification_jobs.update_one(
            {"id": job_id},
            {
                "$set": {
                    "status": "completed",
                    "progress": 100,
                    "result_data": results,
                    "completed_at": datetime.now(timezone.utc).isoformat()
                }
            }
        )
        
        logger.info(f"Verification job {job_id} completed successfully, {total} emails processed")
        
    except Exception as e:
        logger.error(f"Error processing verification job {job_id}: {str(e)}")
        
        # Refund reserved credits on failure
        credits_reserved = job.get('credits_reserved', 0)
        if credits_reserved > 0:
            await db.users.update_one(
                {"id": job['user_id']},
                {"$inc": {"credits": credits_reserved}}
            )
            logger.info(f"Refunded {credits_reserved} credits to user {job['user_id']} due to job failure")
        
        await db.verification_jobs.update_one(
            {"id": job_id},
            {"$set": {"status": "failed", "progress": 0}}
        )

def process_verification_job(job_id: str):
    """Sync wrapper for async verification job processing"""
    import uuid
    asyncio.run(process_verification_job_async(job_id))

async def process_finder_job_async(job_id: str):
    """Process bulk email finder job"""
    from email_finder import find_email
    
    job = await db.finder_jobs.find_one({"id": job_id}, {"_id": 0})
    if not job:
        logger.error(f"Job {job_id} not found")
        return
    
    # Check if job was cancelled
    if job['status'] == 'cancelled':
        logger.info(f"Job {job_id} is cancelled, skipping processing")
        return
    
    # Get user's proxy preference
    user = await db.users.find_one({"id": job['user_id']}, {"_id": 0})
    use_proxy = user.get('use_proxy', False) if user else False
    
    # Update status to processing
    await db.finder_jobs.update_one(
        {"id": job_id},
        {"$set": {"status": "processing"}}
    )
    
    try:
        # Parse input CSV
        csv_data = job['input_data']
        reader = list(csv.DictReader(io.StringIO(csv_data)))
        
        results = []
        total = len(reader)
        total_credits_used = 0
        credits_reserved = job.get('credits_reserved', 0)
        
        for i, row in enumerate(reader, start=1):
            # Check if job was cancelled during processing
            current_job = await db.finder_jobs.find_one({"id": job_id}, {"_id": 0, "status": 1})
            if current_job and current_job.get('status') == 'cancelled':
                logger.info(f"Job {job_id} cancelled during processing")
                # Refund unused reserved credits
                unused_credits = credits_reserved - total_credits_used
                if unused_credits > 0:
                    await db.users.update_one(
                        {"id": job['user_id']},
                        {"$inc": {"credits": unused_credits}}
                    )
                    logger.info(f"Refunded {unused_credits} unused credits to user {job['user_id']}")
                return
            
            first_name = row.get('first_name', '').strip()
            last_name = row.get('last_name', '').strip()
            domain = row.get('domain', '').strip()
            
            if not first_name or not last_name or not domain:
                result = {
                    **row,
                    "found": False,
                    "email": None,
                    "pattern": None,
                    "status": "invalid_input",
                    "attempts": 0
                }
                results.append(result)
                continue
            
            # Check if user has enough credits for additional attempts
            current_user = await db.users.find_one({"id": job['user_id']}, {"_id": 0, "credits": 1})
            available_credits = current_user.get('credits', 0) if current_user else 0
            
            # If we've used all reserved credits and need more
            if total_credits_used >= credits_reserved and available_credits < 1:
                # Not enough credits, mark remaining as failed
                result = {
                    **row,
                    "found": False,
                    "email": None,
                    "pattern": None,
                    "status": "insufficient_credits",
                    "attempts": 0
                }
                results.append(result)
                logger.warning(f"Insufficient credits for finder job {job_id} at row {i}")
                continue
            
            finder_result = await find_email(first_name, last_name, domain, use_proxy=use_proxy)
            result = {**row, **finder_result}
            results.append(result)
            
            credits_for_this = finder_result.get('attempts', 1)
            total_credits_used += credits_for_this
            
            # If we exceed reserved credits, deduct additional from user account
            if total_credits_used > credits_reserved:
                additional_credits = total_credits_used - credits_reserved
                deduct_result = await db.users.update_one(
                    {"id": job['user_id'], "credits": {"$gte": additional_credits}},
                    {"$inc": {"credits": -additional_credits}}
                )
                if deduct_result.modified_count > 0:
                    credits_reserved = total_credits_used  # Update reserved to match used
                    await db.finder_jobs.update_one(
                        {"id": job_id},
                        {"$set": {"credits_reserved": credits_reserved}}
                    )
            
            # Update progress
            progress = int((i / total) * 100)
            await db.finder_jobs.update_one(
                {"id": job_id},
                {"$set": {"progress": progress}}
            )
        
        # Handle credit reconciliation
        # If we used less than reserved, refund the difference
        if total_credits_used < credits_reserved:
            refund_credits = credits_reserved - total_credits_used
            await db.users.update_one(
                {"id": job['user_id']},
                {"$inc": {"credits": refund_credits}}
            )
            logger.info(f"Refunded {refund_credits} unused credits to user {job['user_id']}")
        
        # Update job with results
        await db.finder_jobs.update_one(
            {"id": job_id},
            {
                "$set": {
                    "status": "completed",
                    "progress": 100,
                    "result_data": results,
                    "credits_used": total_credits_used,
                    "completed_at": datetime.now(timezone.utc).isoformat()
                }
            }
        )
        
        logger.info(f"Finder job {job_id} completed successfully, {total_credits_used} credits used")
        
    except Exception as e:
        logger.error(f"Error processing finder job {job_id}: {str(e)}")
        
        # Refund all reserved credits on failure
        credits_reserved = job.get('credits_reserved', 0)
        if credits_reserved > 0:
            await db.users.update_one(
                {"id": job['user_id']},
                {"$inc": {"credits": credits_reserved}}
            )
            logger.info(f"Refunded {credits_reserved} credits to user {job['user_id']} due to job failure")
        
        await db.finder_jobs.update_one(
            {"id": job_id},
            {"$set": {"status": "failed", "progress": 0}}
        )

def process_finder_job(job_id: str):
    """Sync wrapper for async finder job processing"""
    import uuid
    asyncio.run(process_finder_job_async(job_id))
