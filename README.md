# Email Verifier & Finder Application

A professional full-stack email verification and finder tool with bulk processing, API access, and payment integration.

## Features

### Core Features
- **Email Verification**: Validate email addresses with SMTP, DNS, and syntax checks
- **Email Finder**: Find email addresses using name and domain with smart pattern matching
- **Bulk Processing**: Process up to 1,000 emails at once via CSV upload
- **API Access**: REST API with API key authentication
- **Credit System**: Pay-as-you-go pricing with multiple plans
- **Background Jobs**: Async processing with RQ + Redis
- **Super Admin Panel**: SEO management, plans, payment providers

### Default Super Admin Account
- **Email**: admin@emailverifier.com
- **Password**: admin123
- **Credits**: 10,000

### Pricing Plans
- **Starter**: $5 for 1,000 credits
- **Professional**: $10 for 1,500 credits
- **Business**: $25 for 5,000 credits
- **Signup Bonus**: 20 free credits

### API Endpoints
All endpoints require Bearer token authentication (except public endpoints)

#### Authentication
- `POST /api/auth/signup` - Create account
- `POST /api/auth/verify-otp` - Verify email with OTP
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user
- `POST /api/auth/generate-api-key` - Generate API key

#### Email Verification
- `POST /api/verify/single?email=user@example.com` - Verify single email
- `POST /api/verify/bulk` - Upload CSV
- `GET /api/verify/job/{job_id}` - Check status
- `GET /api/verify/job/{job_id}/download` - Download results

#### Email Finder
- `POST /api/finder/single?first_name=John&last_name=Doe&domain=example.com`
- `POST /api/finder/bulk` - Upload CSV
- `GET /api/finder/job/{job_id}` - Check status
- `GET /api/finder/job/{job_id}/download` - Download results

### Tech Stack
- **Backend**: FastAPI, MongoDB, Redis, RQ
- **Frontend**: React 19, TailwindCSS, Shadcn/UI
- **Email**: Gmail SMTP
- **Payments**: PayPal (active), Crypto (planned)

### Services Running
- Backend: http://0.0.0.0:8001 (mapped to /api)
- Frontend: https://transaction-shield-2.preview.emergentagent.com
- MongoDB: localhost:27017
- Redis: localhost:6379
- RQ Worker: Background processing

Happy verifying!
