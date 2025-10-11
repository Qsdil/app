import asyncio
from typing import Dict, List
from email_verifier import verify_email_address
import logging

logger = logging.getLogger(__name__)

# Email pattern combinations
DEFAULT_PATTERNS = [
    "first.last@domain",
    "first@domain",
    "last@domain",
    "flast@domain",
    "lfirst@domain",
    "f.last@domain",
    "l.first@domain"
]

def generate_email_combinations(first_name: str, last_name: str, domain: str) -> List[str]:
    """Generate all possible email combinations"""
    first = first_name.lower().strip()
    last = last_name.lower().strip()
    
    combinations = [
        f"{first}.{last}@{domain}",
        f"{first}@{domain}",
        f"{last}@{domain}",
        f"{first[0]}{last}@{domain}" if first else f"{last}@{domain}",
        f"{last[0]}{first}@{domain}" if last else f"{first}@{domain}",
        f"{first[0]}.{last}@{domain}" if first else f"{last}@{domain}",
        f"{last[0]}.{first}@{domain}" if last else f"{first}@{domain}"
    ]
    
    # Remove duplicates while preserving order
    seen = set()
    unique_combinations = []
    for combo in combinations:
        if combo not in seen:
            seen.add(combo)
            unique_combinations.append(combo)
    
    return unique_combinations

async def find_email(first_name: str, last_name: str, domain: str, use_proxy: bool = False) -> Dict:
    """Find and verify email address using pattern matching
    
    Args:
        first_name: First name
        last_name: Last name
        domain: Domain name
        use_proxy: Whether to use proxy for verification (default: False)
    """
    combinations = generate_email_combinations(first_name, last_name, domain)
    
    result = {
        "first_name": first_name,
        "last_name": last_name,
        "domain": domain,
        "found": False,
        "email": None,
        "pattern": None,
        "attempts": 0,
        "is_free_mail": False,
        "is_catch_all": False,
        "provider": None,
        "used_proxy": use_proxy
    }
    
    for email in combinations:
        result["attempts"] += 1
        logger.info(f"Trying email: {email}")
        
        verification = await verify_email_address(email, use_proxy=use_proxy)
        
        if verification["status"] == "valid":
            result["found"] = True
            result["email"] = email
            result["pattern"] = determine_pattern(email, first_name, last_name, domain)
            result["is_free_mail"] = verification.get("is_free_mail", False)
            result["is_catch_all"] = verification.get("is_catch_all", False)
            result["provider"] = verification.get("provider")
            break
        
        # Small delay to avoid rate limiting
        await asyncio.sleep(0.5)
    
    return result

def determine_pattern(email: str, first_name: str, last_name: str, domain: str) -> str:
    """Determine which pattern was used for the email"""
    local = email.split('@')[0].lower()
    first = first_name.lower()
    last = last_name.lower()
    
    if local == f"{first}.{last}":
        return "first.last@domain"
    elif local == first:
        return "first@domain"
    elif local == last:
        return "last@domain"
    elif local == f"{first[0]}{last}":
        return "flast@domain"
    elif local == f"{last[0]}{first}":
        return "lfirst@domain"
    elif local == f"{first[0]}.{last}":
        return "f.last@domain"
    elif local == f"{last[0]}.{first}":
        return "l.first@domain"
    else:
        return "unknown"
