# Security Guide

This document outlines the security measures implemented in the AI-Guided Learning Platform and provides guidance for secure deployment and operation.

## Security Features

### Authentication & Authorization
- **JWT-based authentication** with separate access and refresh tokens
- **Role-based access control** (student, instructor, admin)
- **Password strength requirements** (8+ characters, complexity requirements)
- **Rate limiting** on authentication endpoints
- **Session management** with secure token storage

### Input Validation & Sanitization
- **Comprehensive input validation** using validator library
- **SQL injection prevention** through parameterized queries
- **XSS protection** via input sanitization and CSP headers
- **Email validation** with domain and format checks
- **File upload validation** with type and size restrictions

### API Security
- **CORS configuration** with specific origin allowlist
- **Rate limiting** on all API endpoints
- **Request size limits** to prevent DoS attacks
- **Security headers** via Helmet.js
- **Request ID tracking** for audit trails

### Data Protection
- **Password hashing** using bcrypt with configurable rounds (minimum 12)
- **Environment variable validation** at startup
- **Secrets management** with no hardcoded credentials
- **Database connection pooling** with timeout protection

### Monitoring & Logging
- **Structured logging** with Winston
- **Error tracking** via Sentry integration
- **Request correlation** IDs for audit trails
- **Security event logging** for failed authentication attempts

## Security Configuration

### Environment Variables

**Required Security Variables:**
```bash
# JWT Secrets (minimum 32 characters each, must be different)
JWT_SECRET=your-strong-jwt-secret-32-chars-minimum
JWT_REFRESH_SECRET=your-different-refresh-secret
SESSION_SECRET=your-session-secret

# Database Credentials
DATABASE_PASSWORD=your-strong-database-password

# Bcrypt Rounds (minimum 12 for production)
BCRYPT_ROUNDS=14
```

**Rate Limiting Configuration:**
```bash
RATE_LIMIT_WINDOW_MS=900000  # 15 minutes
RATE_LIMIT_MAX_REQUESTS=100  # Per window
RATE_LIMIT_SKIP_SUCCESSFUL_REQUESTS=true
```

**CORS Configuration:**
```bash
FRONTEND_URL=https://your-domain.com
ALLOWED_ORIGINS=https://your-domain.com,https://admin.your-domain.com
CORS_CREDENTIALS=true
```

### Security Headers

The application automatically configures security headers including:
- **Content Security Policy** (CSP)
- **HTTP Strict Transport Security** (HSTS)
- **X-Frame-Options** to prevent clickjacking
- **X-Content-Type-Options** to prevent MIME sniffing
- **Referrer Policy** for privacy protection

### Database Security

- Use SSL connections in production (`DATABASE_SSL=true`)
- Implement database user with minimal required permissions
- Regular security updates for PostgreSQL
- Network isolation for database servers

## Secure Deployment

### Docker Security

**Production Docker Configuration:**
```yaml
# Use non-root user in containers
USER node

# Read-only root filesystem where possible
read_only: true

# Drop unnecessary capabilities
cap_drop:
  - ALL

# Use specific image tags, not 'latest'
image: postgres:15-alpine
```

### Network Security

- **Reverse proxy** (Nginx) for SSL termination
- **Internal network** for service communication
- **Firewall rules** to restrict external access
- **DDoS protection** at infrastructure level

### SSL/TLS Configuration

```nginx
# Nginx SSL Configuration
ssl_protocols TLSv1.2 TLSv1.3;
ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512;
ssl_prefer_server_ciphers off;
ssl_session_cache shared:SSL:10m;
```

## Security Monitoring

### Log Monitoring

Monitor for the following security events:
- Failed authentication attempts
- Rate limit violations
- Invalid input validation attempts
- Unusual API access patterns
- Database connection failures

### Alerting Setup

Configure alerts for:
- Multiple failed login attempts from single IP
- Rate limit threshold breaches
- Application errors and exceptions
- Database connection issues
- High memory/CPU usage

### Regular Security Tasks

**Daily:**
- Review security logs for anomalies
- Monitor failed authentication attempts
- Check application error rates

**Weekly:**
- Review access logs for unusual patterns
- Validate backup integrity
- Check SSL certificate expiry

**Monthly:**
- Update dependencies with security patches
- Review user access permissions
- Audit database user privileges
- Test backup and recovery procedures

## Incident Response

### Security Incident Procedure

1. **Immediate Response**
   - Isolate affected systems
   - Preserve logs and evidence
   - Document incident timeline

2. **Assessment**
   - Determine scope of compromise
   - Identify affected data/users
   - Assess business impact

3. **Containment**
   - Apply security patches
   - Reset compromised credentials
   - Update security configurations

4. **Recovery**
   - Restore from clean backups if needed
   - Verify system integrity
   - Resume normal operations

5. **Post-Incident**
   - Conduct security review
   - Update security procedures
   - Implement additional controls

### Emergency Contacts

- Security Team Lead: [contact info]
- Infrastructure Team: [contact info]
- Legal/Compliance: [contact info]

## Security Testing

### Regular Security Assessments

- **Dependency scanning** for known vulnerabilities
- **Static code analysis** for security issues
- **Penetration testing** (annual)
- **Security code reviews** for major changes

### Automated Security Checks

```bash
# Dependency vulnerability scanning
npm audit
npm audit fix

# TypeScript security linting
npm run lint:security

# Container security scanning
docker scan learning-platform:latest
```

## Compliance

### Data Protection

- **Data minimization** - collect only necessary data
- **Purpose limitation** - use data only for stated purposes
- **Storage limitation** - retain data only as long as needed
- **Data subject rights** - provide access and deletion capabilities

### Audit Requirements

- Maintain logs for minimum 90 days
- Track all data access and modifications
- Document security configurations
- Regular compliance assessments

## Security Contacts

For security issues or questions:
- **Security Email**: security@your-domain.com
- **Bug Bounty**: Responsible disclosure encouraged
- **Emergency**: Follow incident response procedure

---

**Last Updated**: [Current Date]
**Version**: 1.0
**Review Schedule**: Quarterly