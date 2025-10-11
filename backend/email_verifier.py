import re
import dns.resolver
import smtplib
import asyncio
import random
from typing import Dict
import logging

logger = logging.getLogger(__name__)

EMAIL_REGEX = re.compile(r"[^@]+@[^@]+\.[^@]+")
DISPOSABLE_DOMAINS = {"mailinator.com", "10minutemail.com", "guerrillamail.com", "tempmail.com", "throwaway.email"}
ROLE_BASED_PREFIXES = {"info", "support", "admin", "sales", "contact", "help", "noreply"}

# Free email providers
FREE_EMAIL_PROVIDERS = {
    "gmail.com": "gsuite",
    "googlemail.com": "gsuite",
    "yahoo.com": "yahoo",
    "yahoo.co.uk": "yahoo",
    "outlook.com": "outlook",
    "hotmail.com": "outlook",
    "live.com": "outlook",
    "aol.com": "aol",
    "zoho.com": "zohomail",
    "protonmail.com": "protonmail",
    "icloud.com": "icloud"
}

# Free proxy list (basic public proxies)
FREE_PROXIES = [
    None  # No proxy for basic testing - in production, add actual proxy URLs
]

def get_random_proxy():
    """Get a random proxy from the pool"""
    return random.choice(FREE_PROXIES)

async def verify_email_address(email: str, use_proxy: bool = False) -> Dict:
    """Verify a single email address
    
    Args:
        email: Email address to verify
        use_proxy: Whether to use proxy for verification (default: False, uses user's IP)
    """
    result = {
        "email": email,
        "status": "invalid",
        "reason": "unknown",
        "is_free_mail": False,
        "is_catch_all": False,
        "provider": None,
        "used_proxy": use_proxy
    }
    
    # Syntax validation
    if not EMAIL_REGEX.match(email):
        result["reason"] = "bad_syntax"
        return result
    
    domain = email.split('@')[1].lower()
    local = email.split('@')[0].lower()
    
    # Check if free email provider
    if domain in FREE_EMAIL_PROVIDERS:
        result["is_free_mail"] = True
        result["provider"] = FREE_EMAIL_PROVIDERS[domain]
    
    # Disposable domain check
    if domain in DISPOSABLE_DOMAINS:
        result["reason"] = "disposable_domain"
        return result
    
    # Role-based check
    if local in ROLE_BASED_PREFIXES:
        result["reason"] = "role_based"
        return result
    
    # DNS/MX record check
    try:
        records = dns.resolver.resolve(domain, 'MX')
        mx_record = str(records[0].exchange)
    except Exception as e:
        logger.error(f"MX lookup failed for {domain}: {str(e)}")
        result["reason"] = "no_mx"
        return result
    
    # Detect provider from MX record
    if not result["provider"]:
        mx_lower = mx_record.lower()
        if "google" in mx_lower or "gmail" in mx_lower:
            result["provider"] = "gsuite"
        elif "outlook" in mx_lower or "microsoft" in mx_lower:
            result["provider"] = "outlook"
        elif "yahoo" in mx_lower:
            result["provider"] = "yahoo"
        elif "aol" in mx_lower:
            result["provider"] = "aol"
        elif "zoho" in mx_lower:
            result["provider"] = "zohomail"
        else:
            result["provider"] = "customsmtp"
    
    # SMTP verification
    # Note: Proxy support for SMTP is complex and requires SOCKS proxy
    # For now, we always use direct connection as most proxies don't support SMTP
    # In production, use commercial SMTP proxy services or VPN
    
    if use_proxy:
        logger.info(f"Proxy requested for {email}, but SMTP proxying not implemented. Using direct connection.")
        # In production, implement SOCKS proxy support here
        # or use a commercial email verification API that supports proxies
    
    try:
        # Test for catch-all domain
        server = smtplib.SMTP(timeout=10)
        server.connect(mx_record)
        server.helo("verifier.example.com")
        server.mail("probe@verifier.example.com")
        code, _ = server.rcpt(f"nonexistent{random.randint(1000, 9999)}@{domain}")
        server.quit()
        
        if code == 250:
            result["is_catch_all"] = True
            result["status"] = "risky"
            result["reason"] = "domain_accepts_all"
            return result
    except Exception as e:
        logger.debug(f"Catch-all test failed: {str(e)}")
    
    # Actual email verification
    def smtp_check():
        try:
            server = smtplib.SMTP(timeout=10)
            server.connect(mx_record)
            server.helo("verifier.example.com")
            server.mail("verifier@example.com")
            code, msg = server.rcpt(email)
            server.quit()
            return code, msg
        except Exception as e:
            logger.error(f"SMTP check failed for {email}: {str(e)}")
            return None, str(e)
    
    code, msg = smtp_check()
    
    # Retry on temporary failures
    if code in [421, 450, 451, 452, 503]:
        await asyncio.sleep(5)
        code, msg = smtp_check()
    
    if code == 250:
        result["status"] = "valid"
        result["reason"] = "smtp_ok"
    elif code is None:
        result["status"] = "risky"
        result["reason"] = "smtp_timeout"
    elif code in [421, 450, 451, 452, 503]:
        result["status"] = "risky"
        result["reason"] = f"smtp_soft_fail_{code}"
    elif code == 550:
        result["reason"] = "smtp_reject"
    else:
        result["reason"] = f"smtp_{code}"
    
    return result
