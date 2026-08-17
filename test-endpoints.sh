#!/bin/bash

# API Security Test Application - Test Script
# This script tests various endpoints to verify the application is working correctly

BASE_URL="http://localhost:3000"
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${YELLOW}🚀 API Security Test Application - Endpoint Testing${NC}"
echo "=================================================="

# Test health endpoint
echo -e "\n${YELLOW}Testing Health Endpoint...${NC}"
HEALTH_RESPONSE=$(curl -s -w "%{http_code}" -o /tmp/health_response.json ${BASE_URL}/health)
if [ "$HEALTH_RESPONSE" = "200" ]; then
    echo -e "${GREEN}✓ Health endpoint working${NC}"
    cat /tmp/health_response.json | python3 -m json.tool 2>/dev/null || cat /tmp/health_response.json
else
    echo -e "${RED}✗ Health endpoint failed (HTTP $HEALTH_RESPONSE)${NC}"
fi

# Test root endpoint
echo -e "\n${YELLOW}Testing Root Endpoint...${NC}"
ROOT_RESPONSE=$(curl -s -w "%{http_code}" -o /tmp/root_response.json ${BASE_URL}/)
if [ "$ROOT_RESPONSE" = "200" ]; then
    echo -e "${GREEN}✓ Root endpoint working${NC}"
    cat /tmp/root_response.json | python3 -m json.tool 2>/dev/null || cat /tmp/root_response.json
else
    echo -e "${RED}✗ Root endpoint failed (HTTP $ROOT_RESPONSE)${NC}"
fi

# Test API v1 products
echo -e "\n${YELLOW}Testing API v1 Products...${NC}"
V1_RESPONSE=$(curl -s -w "%{http_code}" -o /tmp/v1_response.json ${BASE_URL}/api/v1/products)
if [ "$V1_RESPONSE" = "200" ]; then
    echo -e "${GREEN}✓ API v1 products endpoint working${NC}"
    cat /tmp/v1_response.json | python3 -m json.tool 2>/dev/null || cat /tmp/v1_response.json
else
    echo -e "${RED}✗ API v1 products failed (HTTP $V1_RESPONSE)${NC}"
fi

# Test API v2 products
echo -e "\n${YELLOW}Testing API v2 Products...${NC}"
V2_RESPONSE=$(curl -s -w "%{http_code}" -o /tmp/v2_response.json ${BASE_URL}/api/v2/products)
if [ "$V2_RESPONSE" = "200" ]; then
    echo -e "${GREEN}✓ API v2 products endpoint working${NC}"
    cat /tmp/v2_response.json | python3 -m json.tool 2>/dev/null || cat /tmp/v2_response.json
else
    echo -e "${RED}✗ API v2 products failed (HTTP $V2_RESPONSE)${NC}"
fi

# Test legacy endpoint
echo -e "\n${YELLOW}Testing Legacy Endpoint...${NC}"
LEGACY_RESPONSE=$(curl -s -w "%{http_code}" -o /tmp/legacy_response.json ${BASE_URL}/legacy/old-api/users)
if [ "$LEGACY_RESPONSE" = "200" ]; then
    echo -e "${GREEN}✓ Legacy endpoint working${NC}"
    cat /tmp/legacy_response.json | python3 -m json.tool 2>/dev/null || cat /tmp/legacy_response.json
else
    echo -e "${RED}✗ Legacy endpoint failed (HTTP $LEGACY_RESPONSE)${NC}"
fi

# Test Swagger documentation
echo -e "\n${YELLOW}Testing Swagger Documentation...${NC}"
DOCS_RESPONSE=$(curl -s -w "%{http_code}" -o /tmp/docs_response.html ${BASE_URL}/docs/)
if [ "$DOCS_RESPONSE" = "200" ]; then
    echo -e "${GREEN}✓ Swagger documentation available${NC}"
    echo "Documentation available at: ${BASE_URL}/docs"
else
    echo -e "${RED}✗ Swagger documentation failed (HTTP $DOCS_RESPONSE)${NC}"
fi

# Test OpenAPI JSON
echo -e "\n${YELLOW}Testing OpenAPI JSON...${NC}"
OPENAPI_RESPONSE=$(curl -s -w "%{http_code}" -o /tmp/openapi_response.json ${BASE_URL}/swagger.json)
if [ "$OPENAPI_RESPONSE" = "200" ]; then
    echo -e "${GREEN}✓ OpenAPI specification available${NC}"
    echo "OpenAPI JSON available at: ${BASE_URL}/swagger.json"
else
    echo -e "${RED}✗ OpenAPI specification failed (HTTP $OPENAPI_RESPONSE)${NC}"
fi

# Test authentication endpoints
echo -e "\n${YELLOW}Testing User Registration...${NC}"
REGISTER_RESPONSE=$(curl -s -w "%{http_code}" -o /tmp/register_response.json \
    -X POST ${BASE_URL}/auth/register \
    -H "Content-Type: application/json" \
    -d '{"email":"testuser@example.com","password":"TestPassword123","name":"Test User"}')

if [ "$REGISTER_RESPONSE" = "201" ]; then
    echo -e "${GREEN}✓ User registration working${NC}"
    cat /tmp/register_response.json | python3 -m json.tool 2>/dev/null || cat /tmp/register_response.json
elif [ "$REGISTER_RESPONSE" = "400" ]; then
    echo -e "${YELLOW}⚠ User already exists (this is expected)${NC}"
    cat /tmp/register_response.json | python3 -m json.tool 2>/dev/null || cat /tmp/register_response.json
else
    echo -e "${RED}✗ User registration failed (HTTP $REGISTER_RESPONSE)${NC}"
    cat /tmp/register_response.json 2>/dev/null || echo "No response body"
fi

echo -e "\n${YELLOW}Testing User Login...${NC}"
LOGIN_RESPONSE=$(curl -s -w "%{http_code}" -o /tmp/login_response.json \
    -X POST ${BASE_URL}/auth/login \
    -H "Content-Type: application/json" \
    -d '{"email":"admin@example.com","password":"password"}')

if [ "$LOGIN_RESPONSE" = "200" ]; then
    echo -e "${GREEN}✓ User login working${NC}"
    cat /tmp/login_response.json | python3 -m json.tool 2>/dev/null || cat /tmp/login_response.json

    # Extract JWT token for authenticated tests
    JWT_TOKEN=$(cat /tmp/login_response.json | python3 -c "import sys, json; print(json.load(sys.stdin)['token'])" 2>/dev/null)

    if [ ! -z "$JWT_TOKEN" ]; then
        echo -e "\n${YELLOW}Testing Authenticated Endpoint...${NC}"
        AUTH_RESPONSE=$(curl -s -w "%{http_code}" -o /tmp/auth_response.json \
            -H "Authorization: Bearer $JWT_TOKEN" \
            ${BASE_URL}/users)

        if [ "$AUTH_RESPONSE" = "200" ]; then
            echo -e "${GREEN}✓ Authenticated endpoint working${NC}"
            cat /tmp/auth_response.json | python3 -m json.tool 2>/dev/null || cat /tmp/auth_response.json
        else
            echo -e "${RED}✗ Authenticated endpoint failed (HTTP $AUTH_RESPONSE)${NC}"
        fi
    fi
else
    echo -e "${RED}✗ User login failed (HTTP $LOGIN_RESPONSE)${NC}"
    cat /tmp/login_response.json 2>/dev/null || echo "No response body"
fi

# Clean up temp files
rm -f /tmp/*_response.json /tmp/*_response.html

echo -e "\n${YELLOW}🎯 Testing Complete!${NC}"
echo "=================================================="
echo -e "${GREEN}✅ API Security Test Application is ready for scanning!${NC}"
echo ""
echo "Available endpoints for security scanning:"
echo "- Main API: $BASE_URL"
echo "- API Documentation: $BASE_URL/docs"
echo "- Health Check: $BASE_URL/health"
echo "- WebSocket: ws://localhost:3000"
echo ""
echo "Default login credentials:"
echo "- Admin: admin@example.com / password"
echo "- User: user@example.com / password"
