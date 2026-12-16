import json
from datetime import datetime

try:
    import yaml  # type: ignore
except ImportError:  # pragma: no cover
    yaml = None

def to_yaml(data):
    if yaml is not None:
        return yaml.safe_dump(data, sort_keys=False, allow_unicode=True)
    # minimal fallback YAML emitter
    def emit(obj, indent=0):
        sp = '  ' * indent
        if isinstance(obj, dict):
            lines = []
            for k, v in obj.items():
                if isinstance(v, (dict, list)):
                    lines.append(f"{sp}{k}:")
                    lines.append(emit(v, indent + 1))
                else:
                    lines.append(f"{sp}{k}: {json.dumps(v, ensure_ascii=False)}")
            return '\n'.join(lines)
        if isinstance(obj, list):
            lines = []
            for item in obj:
                if isinstance(item, (dict, list)):
                    lines.append(f"{sp}-")
                    lines.append(emit(item, indent + 1))
                else:
                    lines.append(f"{sp}- {json.dumps(item, ensure_ascii=False)}")
            return '\n'.join(lines)
        return f"{sp}{json.dumps(obj, ensure_ascii=False)}"
    return emit(data)

components = {
    "schemas": {
        "AuthUser": {
            "type": "object",
            "properties": {
                "id": {"type": "string"},
                "email": {"type": ["string", "null"], "format": "email"},
                "displayName": {"type": ["string", "null"]},
                "provider": {"type": ["string", "null"]},
                "pointsBalance": {"type": "integer"},
                "profile": {
                    "type": ["object", "null"],
                    "additionalProperties": True,
                },
            },
        },
        "AuthEmailSignupRequest": {
            "type": "object",
            "required": ["email", "password", "dob", "gender"],
            "properties": {
                "email": {"type": "string", "format": "email"},
                "password": {"type": "string", "minLength": 8},
                "displayName": {"type": "string"},
                "dob": {"type": "string"},
                "gender": {"type": "string"},
            },
        },
        "AuthEmailLoginRequest": {
            "type": "object",
            "required": ["email", "password"],
            "properties": {
                "email": {"type": "string", "format": "email"},
                "password": {"type": "string"},
            },
        },
        "AuthEmailResponse": {
            "type": "object",
            "required": ["user", "token", "access_token"],
            "properties": {
                "user": {"$ref": "#/components/schemas/AuthUser"},
                "token": {"type": "string"},
                "access_token": {"type": "string"},
            },
        },
        "AuthPhoneRequestOtp": {
            "type": "object",
            "required": ["phone", "countryCode"],
            "properties": {
                "phone": {"type": "string"},
                "countryCode": {"type": "string"},
            },
        },
        "AuthPhoneRequestOtpResponse": {
            "type": "object",
            "required": ["requestId", "expiresIn"],
            "properties": {
                "requestId": {"type": "string"},
                "expiresIn": {"type": "integer"},
                "debugCode": {"type": "string"},
            },
        },
        "AuthPhoneVerifyRequest": {
            "type": "object",
            "required": ["requestId", "phone", "code"],
            "properties": {
                "requestId": {"type": "string"},
                "phone": {"type": "string"},
                "code": {"type": "string"},
            },
        },
        "AuthPhoneVerifyResponseSuccess": {
            "type": "object",
            "required": ["token", "user"],
            "properties": {
                "token": {"type": "string"},
                "user": {"$ref": "#/components/schemas/AuthUser"},
            },
        },
        "AuthPhoneVerifyResponsePending": {
            "type": "object",
            "required": ["needsProfile", "verificationId"],
            "properties": {
                "needsProfile": {"type": "boolean"},
                "verificationId": {"type": "string"},
            },
        },
        "AuthCompletePhoneProfileRequest": {
            "type": "object",
            "required": ["phone", "verificationId", "nickname", "birthYear", "gender"],
            "properties": {
                "phone": {"type": "string"},
                "verificationId": {"type": "string"},
                "nickname": {"type": "string"},
                "birthYear": {"type": "integer"},
                "gender": {"type": "string"},
                "region": {"type": "string"},
                "headline": {"type": "string"},
                "bio": {"type": "string"},
                "avatarUri": {"type": "string"},
            },
        },
        "UserSummary": {
            "type": "object",
            "properties": {
                "id": {"type": "string"},
                "email": {"type": ["string", "null"]},
                "displayName": {"type": ["string", "null"]},
                "status": {"type": "string"},
                "provider": {"type": ["string", "null"]},
                "pointsBalance": {"type": "integer"},
                "createdAt": {"type": "string"},
                "profile": {"type": ["object", "null"], "additionalProperties": True},
                "counts": {"type": ["object", "null"], "additionalProperties": True},
            },
        },
        "UsersMeResponse": {
            "type": "object",
            "properties": {
                "ok": {"type": "boolean"},
                "data": {"$ref": "#/components/schemas/UserSummary"},
            },
        },
        "UsersUpdateRequest": {
            "type": "object",
            "properties": {
                "displayName": {"type": "string"},
                "nickname": {"type": "string"},
                "bio": {"type": "string"},
                "region1": {"type": "string"},
                "region2": {"type": "string"},
                "interests": {
                    "oneOf": [
                        {"type": "array", "items": {"type": "string"}},
                        {"type": "string"},
                    ]
                },
                "marketingOptIn": {
                    "oneOf": [
                        {"type": "boolean"},
                        {"type": "string"},
                    ]
                },
                "headline": {"type": "string"},
                "avatarUri": {"type": "string"},
            },
        },
        "PublicUserSearchItem": {
            "type": "object",
            "properties": {
                "id": {"type": "string"},
                "displayName": {"type": ["string", "null"]},
                "nickname": {"type": ["string", "null"]},
                "bio": {"type": ["string", "null"]},
                "interests": {"type": "array", "items": {"type": "string"}},
            },
        },
        "UsersSearchResponse": {
            "type": "object",
            "properties": {
                "ok": {"type": "boolean"},
                "data": {
                    "type": "array",
                    "items": {"$ref": "#/components/schemas/PublicUserSearchItem"},
                },
                "items": {
                    "type": "array",
                    "items": {"$ref": "#/components/schemas/PublicUserSearchItem"},
                },
            },
        },
        "PublicUserProfile": {
            "type": "object",
            "properties": {
                "id": {"type": "string"},
                "displayName": {"type": ["string", "null"]},
                "region1": {"type": ["string", "null"]},
                "region2": {"type": ["string", "null"]},
                "profile": {
                    "type": ["object", "null"],
                    "properties": {
                        "nickname": {"type": ["string", "null"]},
                        "bio": {"type": ["string", "null"]},
                        "headline": {"type": ["string", "null"]},
                        "avatarUri": {"type": ["string", "null"]},
                        "interests": {"type": "array", "items": {"type": "string"}},
                        "badges": {"type": "array", "items": {"type": "string"}},
                    },
                },
            },
        },
        "PublicUserResponse": {
            "type": "object",
            "properties": {
                "ok": {"type": "boolean"},
                "data": {"$ref": "#/components/schemas/PublicUserProfile"},
            },
        },
        "AdminUsersListResponse": {
            "type": "object",
            "properties": {
                "ok": {"type": "boolean"},
                "page": {"type": "integer"},
                "limit": {"type": "integer"},
                "total": {"type": "integer"},
                "totalPages": {"type": "integer"},
                "data": {"type": "array", "items": {"type": "object", "additionalProperties": True}},
            },
        },
        "AdminUserDetailResponse": {
            "type": "object",
            "properties": {
                "ok": {"type": "boolean"},
                "data": {"type": "object", "additionalProperties": True},
            },
        },
        "AdminUserProfileUpdate": {
            "type": "object",
            "additionalProperties": True,
        },
        "AdminUserStatusUpdate": {
            "type": "object",
            "required": ["status"],
            "properties": {
                "status": {"type": "string"},
                "expiresAt": {"type": "string"},
            },
        },
        "AdminUserNote": {
            "type": "object",
            "required": ["note"],
            "properties": {
                "note": {"type": "string"},
            },
        },
        "AdminUserAction": {
            "type": "object",
            "properties": {
                "reason": {"type": "string"},
                "metadata": {"type": "object", "additionalProperties": True},
            },
        },
        "CreatePostRequest": {
            "type": "object",
            "required": ["topicId", "content"],
            "properties": {
                "topicId": {"type": "string"},
                "content": {"type": "string"},
            },
        },
        "Post": {
            "type": "object",
            "properties": {
                "id": {"type": "string"},
                "userId": {"type": "string"},
                "topicId": {"type": "string"},
                "content": {"type": "string"},
                "createdAt": {"type": "string"},
            },
        },
        "PaginatedPosts": {
            "type": "object",
            "properties": {
                "items": {"type": "array", "items": {"$ref": "#/components/schemas/Post"}},
                "nextCursor": {"type": ["string", "null"]},
                "hasMore": {"type": "boolean"},
            },
        },
        "Topic": {
            "type": "object",
            "properties": {
                "id": {"type": "string"},
                "name": {"type": "string"},
                "createdAt": {"type": "string"},
                "postsCount": {"type": "integer"},
            },
        },
        "DiscoverUser": {
            "type": "object",
            "properties": {
                "id": {"type": "string"},
                "email": {"type": "string"},
                "displayName": {"type": ["string", "null"]},
                "gender": {"type": ["string", "null"]},
                "dob": {"type": ["string", "null"]},
                "region1": {"type": ["string", "null"]},
                "region2": {"type": ["string", "null"]},
            },
        },
        "FriendshipRequest": {
            "type": "object",
            "required": ["addresseeId"],
            "properties": {
                "addresseeId": {"type": "string"},
            },
        },
        "Friendship": {
            "type": "object",
            "properties": {
                "id": {"type": "string"},
                "requesterId": {"type": "string"},
                "addresseeId": {"type": "string"},
                "status": {"type": "string"},
                "createdAt": {"type": "string"},
                "updatedAt": {"type": "string"},
            },
            "additionalProperties": True,
        },
        "ChatMessageRequest": {
            "type": "object",
            "required": ["chatId", "content"],
            "properties": {
                "chatId": {"type": "string"},
                "content": {"type": "string"},
            },
        },
        "ChatRoomRequest": {
            "type": "object",
            "required": ["targetUserId"],
            "properties": {
                "targetUserId": {"type": "string"},
            },
        },
        "ChatDirectRequest": {
            "type": "object",
            "required": ["targetUserId"],
            "properties": {
                "targetUserId": {"type": "string"},
            },
        },
        "PointProduct": {
            "type": "object",
            "properties": {
                "id": {"type": "string"},
                "productId": {"type": "string"},
                "label": {"type": "string"},
                "priceText": {"type": "string"},
                "points": {"type": "integer"},
                "recommended": {"type": "boolean"},
                "currency": {"type": "string"},
            },
        },
        "ConfirmPurchaseRequest": {
            "type": "object",
            "required": ["productId", "transactionId", "receipt", "platform"],
            "properties": {
                "productId": {"type": "string"},
                "transactionId": {"type": "string"},
                "receipt": {"type": "string"},
                "platform": {"type": "string"},
            },
        },
        "ConfirmPurchaseResponse": {
            "type": "object",
            "properties": {
                "success": {"type": "boolean"},
                "balance": {"type": "integer"},
            },
        },
        "GiftItem": {
            "type": "object",
            "properties": {
                "id": {"type": "string"},
                "code": {"type": "string"},
                "name": {"type": "string"},
                "description": {"type": "string"},
                "thumbnailUrl": {"type": "string"},
                "imageUrl": {"type": "string"},
                "icon": {"type": "string"},
                "pricePoints": {"type": "integer"},
                "amount": {"type": "integer"},
                "category": {"type": "string"},
                "animationType": {"type": "string"},
                "priceCents": {"type": "integer"},
                "currency": {"type": "string"},
            },
        },
        "LegalDocument": {
            "type": "object",
            "properties": {
                "slug": {"type": "string"},
                "title": {"type": "string"},
                "content": {"type": "string"},
            },
        },
        "Announcement": {
            "type": "object",
            "properties": {
                "id": {"type": "string"},
                "title": {"type": "string"},
                "body": {"type": "string"},
                "isActive": {"type": "boolean"},
                "createdAt": {"type": "string"},
                "startsAt": {"type": ["string", "null"]},
                "endsAt": {"type": ["string", "null"]},
            },
        },
        "AnnouncementCreate": {
            "type": "object",
            "required": ["title", "body"],
            "properties": {
                "title": {"type": "string"},
                "body": {"type": "string"},
                "isActive": {"type": "boolean"},
                "startsAt": {"type": "string"},
                "endsAt": {"type": ["string", "null"]},
            },
        },
        "AnnouncementUpdate": {
            "type": "object",
            "properties": {
                "title": {"type": "string"},
                "body": {"type": "string"},
                "isActive": {"type": "boolean"},
                "startsAt": {"type": "string"},
                "endsAt": {"type": ["string", "null"]},
            },
        },
        "ReportItem": {
            "type": "object",
            "properties": {
                "id": {"type": "string"},
                "reason": {"type": "string"},
                "status": {"type": "string"},
                "createdAt": {"type": "string"},
            },
            "additionalProperties": True,
        },
        "MetricsSummary": {
            "type": "object",
            "properties": {
                "users": {"type": "integer"},
                "posts": {"type": "integer"},
                "chats": {"type": "integer"},
                "reports": {"type": "integer"},
                "activeAnnouncements": {"type": "integer"},
                "bannedWords": {"type": "integer"},
                "activeSubscriptions": {"type": "integer"},
            },
        },
        "MetricsDashboard": {
            "type": "object",
            "additionalProperties": True,
        },
        "CommunityReport": {
            "type": "object",
            "required": ["reason"],
            "properties": {
                "targetUserId": {"type": "string"},
                "postId": {"type": "string"},
                "reason": {"type": "string"},
            },
        },
        "CommunityBlock": {
            "type": "object",
            "required": ["blockedUserId"],
            "properties": {
                "blockedUserId": {"type": "string"},
            },
        },
        "TranslateRequest": {
            "type": "object",
            "required": ["text", "source", "target"],
            "properties": {
                "text": {"type": "string"},
                "source": {"type": "string"},
                "target": {"type": "string"},
            },
        },
        "TranslateResponse": {
            "type": "object",
            "properties": {
                "text": {"type": "string"},
                "provider": {"type": "string"},
                "mode": {"type": "string"},
                "error": {"type": "string"},
            },
        },
        "HealthResponse": {
            "type": "object",
            "properties": {
                "ok": {"type": "boolean"},
                "timestamp": {"type": "string"},
                "components": {"type": "array", "items": {"type": "object", "additionalProperties": True}},
            },
        },
        "AdminSetRoleRequest": {
            "type": "object",
            "required": ["role"],
            "properties": {
                "role": {"type": "string"},
            },
        },
        "RefundRequest": {
            "type": "object",
            "required": ["userId", "platform", "productId", "receiptId"],
            "properties": {
                "userId": {"type": "string"},
                "platform": {"type": "string"},
                "productId": {"type": "string"},
                "receiptId": {"type": "string"},
                "reason": {"type": "string"},
            },
        },
        "Refund": {
            "type": "object",
            "additionalProperties": True,
        },
        "WholesaleConfig": {
            "type": "object",
            "properties": {
                "id": {"type": "string"},
                "vendorCode": {"type": "string", "enum": ["DOMAEMAE", "ONCHANNEL"]},
                "vendorName": {"type": "string"},
                "mode": {"type": "string", "enum": ["MOCK", "LIVE"]},
                "isActive": {"type": "boolean"},
                "vendorUserId": {"type": ["string", "null"]},
                "apiKeyMasked": {"type": "string"},
                "depositBalance": {"type": "integer"},
                "lastCheckedAt": {"type": ["string", "null"], "format": "date-time"},
            },
        },
        "Product": {
            "type": "object",
            "properties": {
                "id": {"type": "string"},
                "title": {"type": "string"},
                "price": {"type": "integer"},
                "originalPrice": {"type": ["integer", "null"]},
                "supplyPrice": {"type": ["integer", "null"]},
                "thumbnailUrl": {"type": ["string", "null"]},
                "images": {"type": "array", "items": {"type": "string"}},
                "detailHtml": {"type": ["string", "null"]},
                "options": {"type": "array", "items": {"type": "object", "additionalProperties": True}},
                "salesType": {"type": "string", "enum": ["GENERAL", "GROUP_BUY"]},
                "vendorCode": {"type": ["string", "null"]},
                "vendorProductId": {"type": ["string", "null"]},
                "vendorOptionId": {"type": ["string", "null"]},
                "isAutoSync": {"type": "boolean"},
            },
        },
        "Order": {
            "type": "object",
            "properties": {
                "id": {"type": "string"},
                "orderNumber": {"type": "string"},
                "productId": {"type": "string"},
                "amount": {"type": "integer"},
                "status": {"type": "string"},
                "vendorCode": {"type": ["string", "null"]},
                "vendorOrderStatus": {"type": "string", "enum": ["NONE", "PENDING_VENDOR_ORDER", "ORDERED", "SHIPPED", "FAILED"]},
                "vendorOrderId": {"type": ["string", "null"]},
                "vendorOptionId": {"type": ["string", "null"]},
                "selectedOptionName": {"type": ["string", "null"]},
                "vendorErrorMessage": {"type": ["string", "null"]},
                "courierCode": {"type": ["string", "null"]},
                "trackingNumber": {"type": ["string", "null"]},
            },
        },
    }
}

endpoints = [
    {
        "path": "/",
        "method": "get",
        "summary": "Redirect to docs",
        "tags": ["root"],
        "public": True,
        "responses": {
            "302": {"description": "Redirect to /docs"}
        },
    },
    {
        "path": "/health",
        "method": "get",
        "summary": "Health check",
        "tags": ["health"],
        "public": True,
        "responses": {
            "200": {
                "description": "Service health",
                "content": {"application/json": {"schema": {"$ref": "#/components/schemas/HealthResponse"}}},
            }
        },
    },
    {
        "path": "/auth/signup/email",
        "method": "post",
        "summary": "Email signup",
        "tags": ["auth"],
        "public": True,
        "aliases": ["/auth/signup", "/auth/register", "/auth/users/signup", "/auth/users/register"],
        "requestBody": {"schema": {"$ref": "#/components/schemas/AuthEmailSignupRequest"}},
        "responses": {
            "201": {"description": "User created", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/AuthEmailResponse"}}}},
            "400": {"description": "Invalid input"},
        },
    },
    {
        "path": "/auth/login/email",
        "method": "post",
        "summary": "Email login",
        "tags": ["auth"],
        "public": True,
        "aliases": ["/auth/login"],
        "requestBody": {"schema": {"$ref": "#/components/schemas/AuthEmailLoginRequest"}},
        "responses": {
            "200": {"description": "Login success", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/AuthEmailResponse"}}}},
            "401": {"description": "Invalid credentials"},
        },
    },
    {
        "path": "/auth/apple",
        "method": "post",
        "summary": "Apple login",
        "tags": ["auth"],
        "public": True,
        "requestBody": {"schema": {"type": "object", "properties": {"token": {"type": "string"}, "idToken": {"type": "string"}, "authorizationCode": {"type": "string"}}, "required": ["token"]}},
        "responses": {
            "400": {"description": "Not implemented"}
        },
    },
    {
        "path": "/auth/phone/request-otp",
        "method": "post",
        "summary": "Request phone OTP",
        "tags": ["auth"],
        "public": True,
        "requestBody": {"schema": {"$ref": "#/components/schemas/AuthPhoneRequestOtp"}},
        "responses": {
            "200": {"description": "OTP issued", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/AuthPhoneRequestOtpResponse"}}}},
            "400": {"description": "Invalid phone"},
        },
    },
    {
        "path": "/auth/phone/verify",
        "method": "post",
        "summary": "Verify phone OTP",
        "tags": ["auth"],
        "public": True,
        "requestBody": {"schema": {"$ref": "#/components/schemas/AuthPhoneVerifyRequest"}},
        "responses": {
            "200": {
                "description": "Verification result",
                "content": {
                    "application/json": {
                        "schema": {
                            "oneOf": [
                                {"$ref": "#/components/schemas/AuthPhoneVerifyResponseSuccess"},
                                {"$ref": "#/components/schemas/AuthPhoneVerifyResponsePending"},
                            ]
                        }
                    }
                },
            },
            "400": {"description": "Invalid request"},
            "401": {"description": "Incorrect code"},
        },
    },
    {
        "path": "/auth/phone/complete-profile",
        "method": "post",
        "summary": "Complete phone profile",
        "tags": ["auth"],
        "public": True,
        "requestBody": {"schema": {"$ref": "#/components/schemas/AuthCompletePhoneProfileRequest"}},
        "responses": {
            "200": {"description": "Account issued", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/AuthPhoneVerifyResponseSuccess"}}}},
            "400": {"description": "Invalid verification"},
            "409": {"description": "Already registered"},
        },
    },
    {
        "path": "/users/me",
        "method": "get",
        "summary": "Get current user",
        "tags": ["users"],
        "public": False,
        "responses": {
            "200": {"description": "Current profile", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/UsersMeResponse"}}}},
            "404": {"description": "Not found"},
        },
    },
    {
        "path": "/users/search",
        "method": "get",
        "summary": "Search users",
        "tags": ["users"],
        "public": False,
        "responses": {
            "200": {"description": "Matches", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/UsersSearchResponse"}}}},
        },
    },
    {
        "path": "/users/{id}",
        "method": "patch",
        "summary": "Update profile",
        "tags": ["users"],
        "public": False,
        "requestBody": {"schema": {"$ref": "#/components/schemas/UsersUpdateRequest"}},
        "responses": {
            "200": {"description": "Updated profile", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/UsersMeResponse"}}}},
            "403": {"description": "Forbidden"},
            "404": {"description": "Not found"},
        },
    },
    {
        "path": "/users/{id}",
        "method": "get",
        "summary": "Get user",
        "tags": ["users"],
        "public": False,
        "responses": {
            "200": {"description": "User detail", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/PublicUserResponse"}}}},
            "404": {"description": "Not found"},
        },
    },
    {
        "path": "/admin/users",
        "method": "get",
        "summary": "Admin list users",
        "tags": ["admin/users"],
        "public": False,
        "responses": {
            "200": {"description": "Paginated", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/AdminUsersListResponse"}}}},
        },
    },
    {
        "path": "/admin/users/{id}",
        "method": "get",
        "summary": "Admin user detail",
        "tags": ["admin/users"],
        "public": False,
        "responses": {
            "200": {"description": "Detail", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/AdminUserDetailResponse"}}}},
            "404": {"description": "Not found"},
        },
    },
    {
        "path": "/admin/users/{id}",
        "method": "patch",
        "summary": "Admin update user",
        "tags": ["admin/users"],
        "public": False,
        "requestBody": {"schema": {"$ref": "#/components/schemas/AdminUserProfileUpdate"}},
        "responses": {
            "200": {"description": "Updated", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/AdminUserDetailResponse"}}}},
        },
    },
    {
        "path": "/admin/users/{id}/status",
        "method": "patch",
        "summary": "Admin update status",
        "tags": ["admin/users"],
        "public": False,
        "requestBody": {"schema": {"$ref": "#/components/schemas/AdminUserStatusUpdate"}},
        "responses": {
            "200": {"description": "Status updated"},
        },
    },
    {
        "path": "/admin/users/{id}/notes",
        "method": "post",
        "summary": "Admin add note",
        "tags": ["admin/users"],
        "public": False,
        "requestBody": {"schema": {"$ref": "#/components/schemas/AdminUserNote"}},
        "responses": {
            "200": {"description": "Note added"},
            "400": {"description": "Missing note"},
        },
    },
    {
        "path": "/admin/users/{id}/actions/resend-verification",
        "method": "post",
        "summary": "Log resend verification",
        "tags": ["admin/users"],
        "public": False,
        "requestBody": {"schema": {"$ref": "#/components/schemas/AdminUserAction"}},
        "responses": {
            "200": {"description": "Logged"},
        },
    },
    {
        "path": "/admin/users/{id}/actions/password-reset",
        "method": "post",
        "summary": "Log password reset",
        "tags": ["admin/users"],
        "public": False,
        "requestBody": {"schema": {"$ref": "#/components/schemas/AdminUserAction"}},
        "responses": {
            "200": {"description": "Logged"},
        },
    },
    {
        "path": "/admin/users/{id}/actions/escalate",
        "method": "post",
        "summary": "Log escalate",
        "tags": ["admin/users"],
        "public": False,
        "requestBody": {"schema": {"$ref": "#/components/schemas/AdminUserAction"}},
        "responses": {
            "200": {"description": "Logged"},
        },
    },
    {
        "path": "/posts",
        "method": "post",
        "summary": "Create post",
        "tags": ["posts"],
        "public": False,
        "requestBody": {"schema": {"$ref": "#/components/schemas/CreatePostRequest"}},
        "responses": {
            "201": {"description": "Created", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/Post"}}}},
        },
    },
    {
        "path": "/posts",
        "method": "get",
        "summary": "List posts",
        "tags": ["posts"],
        "public": False,
        "responses": {
            "200": {"description": "List", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/PaginatedPosts"}}}},
        },
    },
    {
        "path": "/topics/{id}/posts",
        "method": "get",
        "summary": "Posts by topic",
        "tags": ["posts"],
        "public": False,
        "responses": {
            "200": {"description": "List", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/PaginatedPosts"}}}},
        },
    },
    {
        "path": "/topics",
        "method": "get",
        "summary": "List topics",
        "tags": ["topics"],
        "public": False,
        "responses": {
            "200": {"description": "Topics", "content": {"application/json": {"schema": {"type": "array", "items": {"$ref": "#/components/schemas/Topic"}}}}},
        },
    },
    {
        "path": "/discover",
        "method": "get",
        "summary": "Discover users",
        "tags": ["discover"],
        "public": False,
        "responses": {
            "200": {"description": "Matches", "content": {"application/json": {"schema": {"type": "object", "properties": {"ok": {"type": "boolean"}, "data": {"type": "array", "items": {"$ref": "#/components/schemas/DiscoverUser"}}}}}}},
        },
    },
    {
        "path": "/friendships",
        "method": "post",
        "summary": "Send friend request",
        "tags": ["friendships"],
        "public": False,
        "requestBody": {"schema": {"$ref": "#/components/schemas/FriendshipRequest"}},
        "responses": {
            "200": {"description": "Created", "content": {"application/json": {"schema": {"type": "object", "properties": {"ok": {"type": "boolean"}, "data": {"$ref": "#/components/schemas/Friendship"}}}}}},
        },
    },
    {
        "path": "/friendships/{id}/accept",
        "method": "post",
        "summary": "Accept friend",
        "tags": ["friendships"],
        "public": False,
        "responses": {
            "200": {"description": "Accepted", "content": {"application/json": {"schema": {"type": "object", "properties": {"ok": {"type": "boolean"}, "data": {"$ref": "#/components/schemas/Friendship"}}}}}},
        },
    },
    {
        "path": "/friendships/{id}/decline",
        "method": "post",
        "summary": "Decline friend",
        "tags": ["friendships"],
        "public": False,
        "responses": {
            "200": {"description": "Declined", "content": {"application/json": {"schema": {"type": "object", "properties": {"ok": {"type": "boolean"}, "data": {"$ref": "#/components/schemas/Friendship"}}}}}},
        },
    },
    {
        "path": "/friendships/{id}/cancel",
        "method": "post",
        "summary": "Cancel friend",
        "tags": ["friendships"],
        "public": False,
        "responses": {
            "200": {"description": "Cancelled", "content": {"application/json": {"schema": {"type": "object", "properties": {"ok": {"type": "boolean"}, "data": {"$ref": "#/components/schemas/Friendship"}}}}}},
        },
    },
    {
        "path": "/friendships",
        "method": "get",
        "summary": "List friend requests",
        "tags": ["friendships"],
        "public": False,
        "responses": {
            "200": {"description": "Requests", "content": {"application/json": {"schema": {"type": "object", "properties": {"ok": {"type": "boolean"}, "data": {"type": "array", "items": {"$ref": "#/components/schemas/Friendship"}}}}}}},
        },
    },
    {
        "path": "/chats",
        "method": "get",
        "summary": "List chats",
        "tags": ["chats"],
        "public": False,
        "responses": {
            "200": {"description": "Chats", "content": {"application/json": {"schema": {"type": "array", "items": {"type": "object", "additionalProperties": True}}}}},
        },
    },
    {
        "path": "/chats/message",
        "method": "post",
        "summary": "Send message",
        "tags": ["chats"],
        "public": False,
        "requestBody": {"schema": {"$ref": "#/components/schemas/ChatMessageRequest"}},
        "responses": {
            "200": {"description": "Message", "content": {"application/json": {"schema": {"type": "object", "additionalProperties": True}}}},
        },
    },
    {
        "path": "/chats/rooms",
        "method": "post",
        "summary": "Create chat room",
        "tags": ["chats"],
        "public": False,
        "aliases": ["/chats/chat/rooms", "/chats/chats/rooms", "/chats/conversations"],
        "requestBody": {"schema": {"$ref": "#/components/schemas/ChatRoomRequest"}},
        "responses": {
            "200": {"description": "Room", "content": {"application/json": {"schema": {"type": "object", "properties": {"id": {"type": "string"}, "title": {"type": "string"}, "participants": {"type": "array", "items": {"type": "object", "properties": {"id": {"type": "string"}, "displayName": {"type": ["string", "null"]}, "nickname": {"type": ["string", "null"]}, "avatarUri": {"type": ["string", "null"]}}}}}}}}},
        },
    },
    {
        "path": "/chats/rooms/{roomId}/trade-state",
        "method": "get",
        "summary": "Get used-trade escrow state for chat room",
        "tags": ["chats"],
        "public": False,
        "parameters": [{"name": "roomId", "in": "path", "required": True, "schema": {"type": "string"}}],
        "responses": {"200": {"description": "Room trade state"}},
    },
    {
        "path": "/chats/rooms/{roomId}/escrow-request",
        "method": "post",
        "summary": "Send used-trade escrow payment request card in chat",
        "tags": ["chats"],
        "public": False,
        "parameters": [{"name": "roomId", "in": "path", "required": True, "schema": {"type": "string"}}],
        "responses": {"200": {"description": "Escrow request card created"}},
    },
    {
        "path": "/chats/rooms/{roomId}/escrow-pay",
        "method": "post",
        "summary": "Pay used-trade escrow in chat",
        "tags": ["chats"],
        "public": False,
        "parameters": [{"name": "roomId", "in": "path", "required": True, "schema": {"type": "string"}}],
        "responses": {"200": {"description": "Escrow paid"}},
    },
    {
        "path": "/chats/rooms/{roomId}/shipment",
        "method": "post",
        "summary": "Register shipment tracking in used-trade chat",
        "tags": ["chats"],
        "public": False,
        "parameters": [{"name": "roomId", "in": "path", "required": True, "schema": {"type": "string"}}],
        "responses": {"200": {"description": "Shipment registered"}},
    },
    {
        "path": "/chats/rooms/{roomId}/confirm",
        "method": "post",
        "summary": "Confirm purchase and release escrow in used-trade chat",
        "tags": ["chats"],
        "public": False,
        "parameters": [{"name": "roomId", "in": "path", "required": True, "schema": {"type": "string"}}],
        "responses": {"200": {"description": "Purchase confirmed"}},
    },
    {
        "path": "/chats/rooms/{roomId}/review",
        "method": "post",
        "summary": "Submit mutual manner trade review in chat",
        "tags": ["chats"],
        "public": False,
        "parameters": [{"name": "roomId", "in": "path", "required": True, "schema": {"type": "string"}}],
        "responses": {"200": {"description": "Trade review submitted"}},
    },
    {
        "path": "/chats/users/{userId}/trade-reviews",
        "method": "get",
        "summary": "Get accumulated trade review summary for user",
        "tags": ["chats"],
        "public": True,
        "parameters": [{"name": "userId", "in": "path", "required": True, "schema": {"type": "string"}}],
        "responses": {"200": {"description": "User trade review summary"}},
    },
    {
        "path": "/chats/direct",
        "method": "post",
        "summary": "Ensure direct chat",
        "tags": ["chats"],
        "public": False,
        "requestBody": {"schema": {"$ref": "#/components/schemas/ChatDirectRequest"}},
        "responses": {
            "200": {"description": "Direct room", "content": {"application/json": {"schema": {"type": "object", "properties": {"id": {"type": "string"}, "title": {"type": "string"}, "participants": {"type": "array", "items": {"type": "object", "additionalProperties": True}}}}}}},
            "400": {"description": "Invalid target"},
            "404": {"description": "Target not found"},
        },
    },
    {
        "path": "/chats/control-panel",
        "method": "get",
        "summary": "Get 1:1 chat safety control panel snapshot",
        "tags": ["chats"],
        "public": True,
        "responses": {
            "200": {"description": "Chat safety control panel snapshot", "content": {"application/json": {"schema": {"type": "object", "additionalProperties": True}}}},
        },
    },
    {
        "path": "/chats/control-panel/memo",
        "method": "post",
        "summary": "Save chat safety memo",
        "tags": ["chats"],
        "public": True,
        "requestBody": {"schema": {"type": "object", "properties": {"memo": {"type": "string"}}}},
        "responses": {"200": {"description": "Updated memo", "content": {"application/json": {"schema": {"type": "object", "additionalProperties": True}}}}},
    },
    {
        "path": "/chats/control-panel/keywords",
        "method": "post",
        "summary": "Update banned keywords",
        "tags": ["chats"],
        "public": True,
        "requestBody": {"schema": {"type": "object", "properties": {"keywords": {"type": "array", "items": {"type": "string"}}}}},
        "responses": {"200": {"description": "Updated keywords", "content": {"application/json": {"schema": {"type": "object", "additionalProperties": True}}}}},
    },
    {
        "path": "/chats/policy-rules/{id}",
        "method": "patch",
        "summary": "Update chat policy rule",
        "tags": ["chats"],
        "public": True,
        "parameters": [{"name": "id", "in": "path", "required": True, "schema": {"type": "string"}}],
        "requestBody": {"schema": {"type": "object", "additionalProperties": True}},
        "responses": {"200": {"description": "Updated rule", "content": {"application/json": {"schema": {"type": "object", "additionalProperties": True}}}}},
    },
    {
        "path": "/chats/reports/{id}/resolve",
        "method": "post",
        "summary": "Resolve chat safety report",
        "tags": ["chats"],
        "public": True,
        "parameters": [{"name": "id", "in": "path", "required": True, "schema": {"type": "string"}}],
        "requestBody": {"schema": {"type": "object", "additionalProperties": True}},
        "responses": {"200": {"description": "Resolved report", "content": {"application/json": {"schema": {"type": "object", "additionalProperties": True}}}}},
    },
    {
        "path": "/chats/rooms/{id}",
        "method": "patch",
        "summary": "Update chat room by admin",
        "tags": ["chats"],
        "public": True,
        "parameters": [{"name": "id", "in": "path", "required": True, "schema": {"type": "string"}}],
        "requestBody": {"schema": {"type": "object", "additionalProperties": True}},
        "responses": {"200": {"description": "Updated room", "content": {"application/json": {"schema": {"type": "object", "additionalProperties": True}}}}},
    },
    {
        "path": "/store/point-products",
        "method": "get",
        "summary": "List point products",
        "tags": ["store"],
        "public": True,
        "responses": {
            "200": {"description": "Products", "content": {"application/json": {"schema": {"type": "object", "properties": {"items": {"type": "array", "items": {"$ref": "#/components/schemas/PointProduct"}}}}}}},
        },
    },
    {
        "path": "/store/purchases/confirm",
        "method": "post",
        "summary": "Confirm purchase",
        "tags": ["store"],
        "public": False,
        "requestBody": {"schema": {"$ref": "#/components/schemas/ConfirmPurchaseRequest"}},
        "responses": {
            "200": {"description": "Balance", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/ConfirmPurchaseResponse"}}}},
            "400": {"description": "Invalid"},
            "409": {"description": "Duplicate"},
        },
    },
    {
        "path": "/gifts",
        "method": "get",
        "summary": "List gifts",
        "tags": ["gifts"],
        "public": True,
        "responses": {
            "200": {"description": "Gifts", "content": {"application/json": {"schema": {"type": "object", "properties": {"ok": {"type": "boolean"}, "data": {"type": "array", "items": {"$ref": "#/components/schemas/GiftItem"}}, "items": {"type": "array", "items": {"$ref": "#/components/schemas/GiftItem"}}}}}}},
        },
    },
    {
        "path": "/legal-documents/{slug}",
        "method": "get",
        "summary": "Get legal document",
        "tags": ["legal"],
        "public": True,
        "responses": {
            "200": {"description": "Document", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/LegalDocument"}}}},
            "404": {"description": "Not found"},
        },
    },
    {
        "path": "/admin/announcements",
        "method": "get",
        "summary": "Admin list announcements",
        "tags": ["admin/announcements"],
        "public": False,
        "responses": {
            "200": {"description": "Announcements", "content": {"application/json": {"schema": {"type": "object", "properties": {"ok": {"type": "boolean"}, "data": {"type": "array", "items": {"$ref": "#/components/schemas/Announcement"}}}}}}},
        },
    },
    {
        "path": "/admin/announcements",
        "method": "post",
        "summary": "Create announcement",
        "tags": ["admin/announcements"],
        "public": False,
        "requestBody": {"schema": {"$ref": "#/components/schemas/AnnouncementCreate"}},
        "responses": {
            "201": {"description": "Created", "content": {"application/json": {"schema": {"type": "object", "properties": {"ok": {"type": "boolean"}, "data": {"$ref": "#/components/schemas/Announcement"}}}}}},
        },
    },
    {
        "path": "/admin/announcements/{id}",
        "method": "patch",
        "summary": "Update announcement",
        "tags": ["admin/announcements"],
        "public": False,
        "requestBody": {"schema": {"$ref": "#/components/schemas/AnnouncementUpdate"}},
        "responses": {
            "200": {"description": "Updated", "content": {"application/json": {"schema": {"type": "object", "properties": {"ok": {"type": "boolean"}, "data": {"$ref": "#/components/schemas/Announcement"}}}}}},
        },
    },
    {
        "path": "/admin/announcements/{id}",
        "method": "delete",
        "summary": "Delete announcement",
        "tags": ["admin/announcements"],
        "public": False,
        "responses": {
            "200": {"description": "Deleted", "content": {"application/json": {"schema": {"type": "object", "properties": {"ok": {"type": "boolean"}}}}}},
        },
    },
    {
        "path": "/announcements/active",
        "method": "get",
        "summary": "Active announcements",
        "tags": ["announcements"],
        "public": False,
        "responses": {
            "200": {"description": "Active", "content": {"application/json": {"schema": {"type": "object", "properties": {"ok": {"type": "boolean"}, "data": {"type": "array", "items": {"$ref": "#/components/schemas/Announcement"}}}}}}},
        },
    },
    {
        "path": "/announcements",
        "method": "get",
        "summary": "List announcements",
        "tags": ["announcements"],
        "public": False,
        "responses": {
            "200": {"description": "Announcements", "content": {"application/json": {"schema": {"type": "object", "properties": {"ok": {"type": "boolean"}, "data": {"type": "array", "items": {"$ref": "#/components/schemas/Announcement"}}}}}}},
        },
    },
    {
        "path": "/admin/reports",
        "method": "get",
        "summary": "Admin list reports",
        "tags": ["admin/reports"],
        "public": False,
        "responses": {
            "200": {"description": "Reports", "content": {"application/json": {"schema": {"type": "object", "properties": {"ok": {"type": "boolean"}, "data": {"type": "array", "items": {"$ref": "#/components/schemas/ReportItem"}}}}}}},
        },
    },
    {
        "path": "/admin/reports/recent",
        "method": "get",
        "summary": "Recent reports",
        "tags": ["admin/reports"],
        "public": False,
        "responses": {
            "200": {"description": "Recent", "content": {"application/json": {"schema": {"type": "object", "properties": {"ok": {"type": "boolean"}, "data": {"type": "array", "items": {"$ref": "#/components/schemas/ReportItem"}}}}}}},
        },
    },
    {
        "path": "/metrics",
        "method": "get",
        "summary": "Metrics summary",
        "tags": ["metrics"],
        "public": False,
        "responses": {
            "200": {"description": "Summary", "content": {"application/json": {"schema": {"type": "object", "properties": {"ok": {"type": "boolean"}, "data": {"$ref": "#/components/schemas/MetricsSummary"}}}}}},
        },
    },
    {
        "path": "/metrics/dashboard",
        "method": "get",
        "summary": "Metrics dashboard",
        "tags": ["metrics"],
        "public": False,
        "responses": {
            "200": {"description": "Dashboard", "content": {"application/json": {"schema": {"type": "object", "properties": {"ok": {"type": "boolean"}, "data": {"$ref": "#/components/schemas/MetricsDashboard"}}}}}},
        },
    },
    {
        "path": "/community/report",
        "method": "post",
        "summary": "Report content",
        "tags": ["community"],
        "public": False,
        "requestBody": {"schema": {"$ref": "#/components/schemas/CommunityReport"}},
        "responses": {
            "200": {"description": "Reported", "content": {"application/json": {"schema": {"type": "object", "properties": {"ok": {"type": "boolean"}, "id": {"type": "string"}}}}}},
        },
    },
    {
        "path": "/community/block",
        "method": "post",
        "summary": "Block user",
        "tags": ["community"],
        "public": False,
        "requestBody": {"schema": {"$ref": "#/components/schemas/CommunityBlock"}},
        "responses": {
            "200": {"description": "Blocked", "content": {"application/json": {"schema": {"type": "object", "properties": {"ok": {"type": "boolean"}, "id": {"type": "string"}}}}}},
        },
    },
    {
        "path": "/translate",
        "method": "post",
        "summary": "Translate text",
        "tags": ["translate"],
        "public": False,
        "requestBody": {"schema": {"$ref": "#/components/schemas/TranslateRequest"}},
        "responses": {
            "200": {"description": "Translated", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/TranslateResponse"}}}},
        },
    },
    {
        "path": "/icebreakers",
        "method": "get",
        "summary": "Get icebreakers",
        "tags": ["icebreakers"],
        "public": False,
        "responses": {
            "200": {"description": "Prompts", "content": {"application/json": {"schema": {"type": "array", "items": {"type": "string"}}}}},
        },
    },
    {
        "path": "/admin/users/{id}/role",
        "method": "patch",
        "summary": "Set user role",
        "tags": ["admin"],
        "public": False,
        "requestBody": {"schema": {"$ref": "#/components/schemas/AdminSetRoleRequest"}},
        "responses": {
            "200": {"description": "Role updated", "content": {"application/json": {"schema": {"type": "object", "additionalProperties": True}}}},
        },
    },
    {
        "path": "/admin/refunds",
        "method": "get",
        "summary": "List refunds",
        "tags": ["admin"],
        "public": False,
        "responses": {
            "200": {"description": "Refunds", "content": {"application/json": {"schema": {"type": "array", "items": {"$ref": "#/components/schemas/Refund"}}}}},
        },
    },
    {
        "path": "/admin/refunds",
        "method": "post",
        "summary": "Create refund",
        "tags": ["admin"],
        "public": False,
        "requestBody": {"schema": {"$ref": "#/components/schemas/RefundRequest"}},
        "responses": {
            "201": {"description": "Created", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/Refund"}}}},
        },
    },
    {
        "path": "/admin/refunds/{id}/approve",
        "method": "patch",
        "summary": "Approve refund",
        "tags": ["admin"],
        "public": False,
        "responses": {
            "200": {"description": "Approved", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/Refund"}}}},
        },
    },
    {
        "path": "/admin/refunds/{id}/deny",
        "method": "patch",
        "summary": "Deny refund",
        "tags": ["admin"],
        "public": False,
        "responses": {
            "200": {"description": "Denied", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/Refund"}}}},
        },
    },
    {
        "path": "/market/products",
        "method": "get",
        "summary": "마켓 상품 목록 조회 (C2C 중고 & B2C 공동구매)",
        "tags": ["market"],
        "public": True,
        "responses": {
            "200": {"description": "Market products list"},
        },
    },
    {
        "path": "/market/products",
        "method": "post",
        "summary": "마켓 상품 등록 (C2C 중고 & B2C 공구)",
        "tags": ["market"],
        "public": False,
        "responses": {
            "201": {"description": "Created"},
        },
    },
    {
        "path": "/market/products/{id}",
        "method": "get",
        "summary": "마켓 상품 상세 조회",
        "tags": ["market"],
        "public": True,
        "responses": {
            "200": {"description": "Product detail"},
        },
    },
    {
        "path": "/merchants/products",
        "method": "get",
        "summary": "입점사 일반 상시 상품 목록 조회",
        "tags": ["merchants"],
        "public": True,
        "responses": {
            "200": {"description": "Merchant normal products list"},
        },
    },
    {
        "path": "/merchants/products/{id}",
        "method": "get",
        "summary": "입점사 일반 상시 상품 단건 상세 조회",
        "tags": ["merchants"],
        "public": True,
        "responses": {
            "200": {"description": "Merchant normal product detail"},
        },
    },
    {
        "path": "/users/me/notifications",
        "method": "patch",
        "summary": "Update notification settings",
        "tags": ["users"],
        "public": False,
        "responses": {
            "200": {"description": "Notification settings updated"},
        },
    },
    {
        "path": "/market/my-orders",
        "method": "get",
        "summary": "내 에스크로 구매/판매 내역 조회",
        "tags": ["market"],
        "public": False,
        "responses": {
            "200": {"description": "User orders"},
        },
    },
    {
        "path": "/market/my-products",
        "method": "get",
        "summary": "내 판매 물품 목록 조회",
        "tags": ["market"],
        "public": False,
        "responses": {
            "200": {"description": "My market products"},
        },
    },
    {
        "path": "/market/products/{id}/status",
        "method": "patch",
        "summary": "내 판매 물품 상태 변경",
        "tags": ["market"],
        "public": False,
        "responses": {
            "200": {"description": "Updated product status"},
        },
    },
    {
        "path": "/market/products/{id}",
        "method": "delete",
        "summary": "내 판매 물품 삭제",
        "tags": ["market"],
        "public": False,
        "responses": {
            "200": {"description": "Deleted product"},
        },
    },
    {
        "path": "/market/wishlist",
        "method": "get",
        "summary": "내 관심목록(찜한 상품) 조회",
        "tags": ["market"],
        "public": False,
        "responses": {
            "200": {"description": "Wishlist items"},
        },
    },
    {
        "path": "/market/wishlist/toggle",
        "method": "post",
        "summary": "관심상품 찜하기/해제 토글",
        "tags": ["market"],
        "public": False,
        "responses": {
            "200": {"description": "Toggled wishlist state"},
        },
    },
    {
        "path": "/admin/wholesale/configs",
        "method": "get",
        "summary": "도매처(도매매/온채널) API 연동 설정 조회",
        "tags": ["admin-wholesale"],
        "public": False,
        "responses": {
            "200": {"description": "Wholesale config list"},
        },
    },
    {
        "path": "/admin/wholesale/configs/{vendorCode}",
        "method": "put",
        "summary": "도매처 API 키 및 MOCK/LIVE 모드 저장",
        "tags": ["admin-wholesale"],
        "public": False,
        "requestBody": {"schema": {"type": "object", "additionalProperties": True}},
        "responses": {
            "200": {"description": "Updated wholesale config"},
        },
    },
    {
        "path": "/admin/wholesale/configs/{vendorCode}/test",
        "method": "post",
        "summary": "도매처 연동 테스트 및 예치금 잔액 갱신",
        "tags": ["admin-wholesale"],
        "public": False,
        "responses": {
            "200": {"description": "Connection test result"},
        },
    },
    {
        "path": "/admin/wholesale/products/search",
        "method": "get",
        "summary": "도매처 상품 검색 (모꼬 기등록 여부 포함)",
        "tags": ["admin-wholesale"],
        "public": False,
        "responses": {
            "200": {"description": "Wholesale search results"},
        },
    },
    {
        "path": "/admin/wholesale/products/import",
        "method": "post",
        "summary": "선택한 도매 상품을 모꼬 마켓에 일괄 등록",
        "tags": ["admin-wholesale"],
        "public": False,
        "requestBody": {"schema": {"type": "object", "additionalProperties": True}},
        "responses": {
            "201": {"description": "Imported products count"},
        },
    },
    {
        "path": "/admin/wholesale/orders/pending",
        "method": "get",
        "summary": "도매 발주 대기 주문 목록 조회",
        "tags": ["admin-wholesale"],
        "public": False,
        "responses": {
            "200": {"description": "Pending wholesale orders"},
        },
    },
    {
        "path": "/admin/wholesale/orders",
        "method": "get",
        "summary": "도매 발주 전체/상태별 주문 목록 조회",
        "tags": ["admin-wholesale"],
        "public": False,
        "responses": {
            "200": {"description": "Wholesale orders"},
        },
    },
    {
        "path": "/admin/wholesale/orders/batch-order",
        "method": "post",
        "summary": "선택한 주문 도매처 일괄 발주 및 예치금 결제",
        "tags": ["admin-wholesale"],
        "public": False,
        "requestBody": {"schema": {"type": "object", "properties": {"orderIds": {"type": "array", "items": {"type": "string"}}}}},
        "responses": {
            "200": {"description": "Batch order results"},
        },
    },
    {
        "path": "/admin/wholesale/orders/sync-tracking",
        "method": "post",
        "summary": "발주 완료 주문의 송장번호 즉시 동기화",
        "tags": ["admin-wholesale"],
        "public": False,
        "responses": {
            "200": {"description": "Tracking sync result"},
        },
    },
    {
        "path": "/admin/wholesale/analytics",
        "method": "get",
        "summary": "도매 위탁 소싱 수익 및 회사 통합 정산·손익 요약 조회",
        "tags": ["admin-wholesale"],
        "public": False,
        "responses": {
            "200": {"description": "Wholesale and consolidated company analytics"},
        },
    },
    {
        "path": "/admin/wholesale/products/sync",
        "method": "post",
        "summary": "소싱 상품 품절·재고·공급가 즉시 동기화",
        "tags": ["admin-wholesale"],
        "public": False,
        "responses": {
            "200": {"description": "Catalog sync result"},
        },
    },
    {
        "path": "/ads/ssv/admob",
        "method": "get",
        "summary": "Google AdMob SSV 서버 측 검증 및 무료 꿀떡 적립 콜백",
        "tags": ["advertisements & ads"],
        "public": True,
        "responses": {"200": {"description": "SSV verified and awarded"}},
    },
    {
        "path": "/ads/ssv/offerwall/{provider}",
        "method": "post",
        "summary": "오퍼월 Postback 리워드 적립 콜백 (POST)",
        "tags": ["advertisements & ads"],
        "public": True,
        "responses": {"200": {"description": "Offerwall postback processed"}},
    },
    {
        "path": "/ads/ssv/offerwall/{provider}",
        "method": "get",
        "summary": "오퍼월 Postback 리워드 적립 콜백 (GET)",
        "tags": ["advertisements & ads"],
        "public": True,
        "responses": {"200": {"description": "Offerwall postback processed"}},
    },
    {
        "path": "/store/rewards/offerwalls",
        "method": "get",
        "summary": "활성화된 오퍼월 매체 목록 및 바인딩 웹뷰 URL 조회",
        "tags": ["store"],
        "public": True,
        "responses": {"200": {"description": "Active offerwall list"}},
    },
    {
        "path": "/admin/offerwalls",
        "method": "get",
        "summary": "관리자 오퍼월 제휴 매체 설정 목록 조회",
        "tags": ["admin"],
        "public": False,
        "responses": {"200": {"description": "Admin offerwalls"}},
    },
    {
        "path": "/admin/offerwalls/{provider}",
        "method": "put",
        "summary": "관리자 오퍼월 매체 설정 저장 (ON/OFF, 키 암호화, 지급 비율)",
        "tags": ["admin"],
        "public": False,
        "responses": {"200": {"description": "Offerwall updated"}},
    },
    {
        "path": "/admin/offerwalls/{provider}/test",
        "method": "post",
        "summary": "오퍼월 URL 바인딩 및 Postback 정산 시뮬레이션 테스트",
        "tags": ["admin"],
        "public": False,
        "responses": {"200": {"description": "Offerwall test result"}},
    },
    {
        "path": "/store/rewards/referral/verify-ci",
        "method": "post",
        "summary": "휴대폰 본인인증(CI) 완료 및 친구초대/3인 파티 공구 보상 지급",
        "tags": ["store"],
        "public": False,
        "responses": {"200": {"description": "CI verified and referral/party rewarded"}},
    },
    {
        "path": "/store/rewards/summary",
        "method": "get",
        "summary": "리워드 현황, 웰컴 기프티콘 달성 게이지 및 주간 래플 요약 조회",
        "tags": ["store"],
        "public": True,
        "responses": {"200": {"description": "Rewards summary and welcome mission status"}},
    },
    {
        "path": "/store/rewards/welcome-spin",
        "method": "post",
        "summary": "신규 CI 인증 회원 1회 한정 웰컴 기프티콘 스핀 룰렛 보상 지급",
        "tags": ["store"],
        "public": False,
        "responses": {"200": {"description": "Welcome spin reward granted"}},
    },
    {
        "path": "/store/rewards/capsule-open",
        "method": "post",
        "summary": "광고 시청/출석 완료 후 모꼬 캡슐 오픈(5~50 랜덤 무료 꿀떡 + 래플 응모권)",
        "tags": ["store"],
        "public": False,
        "responses": {"200": {"description": "Capsule opened and raffle ticket awarded"}},
    },
    {
        "path": "/store/rewards/raffle",
        "method": "get",
        "summary": "주간 꿀떡 래플 경품, 응모권 수, 참여자 수 및 마감 카운트다운 조회",
        "tags": ["store"],
        "public": True,
        "responses": {"200": {"description": "Weekly raffle status"}},
    },
    {
        "path": "/events/active",
        "method": "get",
        "summary": "진행 중인 이벤트 캠페인 목록 조회",
        "tags": ["events"],
        "public": True,
        "responses": {"200": {"description": "Active event campaigns"}},
    },
    {
        "path": "/events/ended",
        "method": "get",
        "summary": "종료된 이벤트 캠페인 목록 조회",
        "tags": ["events"],
        "public": True,
        "responses": {"200": {"description": "Ended event campaigns"}},
    },
    {
        "path": "/events/{id}/progress",
        "method": "get",
        "summary": "유저별 이벤트 캠페인 진행률 및 단계 완료 상태 조회",
        "tags": ["events"],
        "public": True,
        "responses": {"200": {"description": "Campaign user progress"}},
    },
    {
        "path": "/events/{id}/spin",
        "method": "post",
        "summary": "이벤트 캠페인 1단계 룰렛 스핀 실행",
        "tags": ["events"],
        "public": False,
        "responses": {"201": {"description": "Spin result and updated progress"}},
    },
    {
        "path": "/events/{id}/ad-spin-charge",
        "method": "post",
        "summary": "보상형 광고 시청 후 룰렛 스핀 기회 충전",
        "tags": ["events"],
        "public": False,
        "responses": {"201": {"description": "Charged bonus spins and updated progress"}},
    },
    {
        "path": "/events/{id}/ad-step",
        "method": "post",
        "summary": "이벤트 캠페인 2단계 광고 시청 미션 적립",
        "tags": ["events"],
        "public": False,
        "responses": {"201": {"description": "Ad step result and updated progress"}},
    },
    {
        "path": "/events/{id}/claim",
        "method": "post",
        "summary": "이벤트 캠페인 100% 달성 최종 보상 수령",
        "tags": ["events"],
        "public": False,
        "responses": {"201": {"description": "Final reward claimed"}},
    },
    {
        "path": "/events/{id}/party/status",
        "method": "get",
        "summary": "100원 3인 파티 공구 카탈로그 및 진행 라운드 조회",
        "tags": ["events"],
        "public": True,
        "responses": {"200": {"description": "Party 100 group-buy catalog and active round"}},
    },
    {
        "path": "/events/{id}/party/start",
        "method": "post",
        "summary": "100원 3인 파티 공구 상품 선택 및 새 라운드 시작",
        "tags": ["events"],
        "public": False,
        "responses": {"201": {"description": "Party round started"}},
    },
    {
        "path": "/events/{id}/party/ad-step",
        "method": "post",
        "summary": "100원 3인 파티 공구 추가 광고 시청 조건 완료",
        "tags": ["events"],
        "public": False,
        "responses": {"201": {"description": "Party ad step verified"}},
    },
    {
        "path": "/events/{id}/party/claim-order",
        "method": "post",
        "summary": "100원 3인 파티 공구 초대 달성 후 100원 주문 확정",
        "tags": ["events"],
        "public": False,
        "responses": {"201": {"description": "Party 100 order created"}},
    },
    {
        "path": "/events/{id}/raffle/status",
        "method": "get",
        "summary": "주간 추첨·캡슐형 현황, 티켓, 경품 라인업, 당첨자 및 후기 조회",
        "tags": ["events"],
        "public": True,
        "responses": {"200": {"description": "Raffle status, tickets, winners and reviews"}},
    },
    {
        "path": "/events/{id}/raffle/open-capsule",
        "method": "post",
        "summary": "모꼬 캡슐 오픈 (응모 티켓 +1 및 보너스 꿀떡 지급)",
        "tags": ["events"],
        "public": False,
        "responses": {"201": {"description": "Capsule opened"}},
    },
    {
        "path": "/events/{id}/raffle/reviews",
        "method": "post",
        "summary": "당첨자 전용 인증 후기 작성 및 보너스 꿀떡 지급",
        "tags": ["events"],
        "public": False,
        "responses": {"201": {"description": "Raffle review created"}},
    },
    {
        "path": "/admin/events/{id}/raffle/draw-now",
        "method": "post",
        "summary": "어드민 주간 추첨 즉시 실행",
        "tags": ["admin"],
        "public": False,
        "responses": {"201": {"description": "Raffle draw executed"}},
    },
    {
        "path": "/admin/events/raffle/reviews/{reviewId}/hide",
        "method": "patch",
        "summary": "어드민 당첨 후기 숨김/노출 제어",
        "tags": ["admin"],
        "public": False,
        "responses": {"200": {"description": "Raffle review visibility updated"}},
    },
    {
        "path": "/admin/events/party-products",
        "method": "get",
        "summary": "어드민 100원 파티 공구 연결 가능 상품 풀 조회",
        "tags": ["admin"],
        "public": False,
        "responses": {"200": {"description": "Pool of products for 100-won party event"}},
    },
    {
        "path": "/admin/events/party-products/{id}/thumbnail",
        "method": "patch",
        "summary": "어드민 100원 파티 공구 상품 썸네일 교체",
        "tags": ["admin"],
        "public": False,
        "responses": {"200": {"description": "Updated product thumbnail"}},
    },
    {
        "path": "/admin/events",
        "method": "get",
        "summary": "어드민 전체 이벤트 캠페인 목록 조회",
        "tags": ["admin"],
        "public": False,
        "responses": {"200": {"description": "All event campaigns"}},
    },
    {
        "path": "/admin/events",
        "method": "post",
        "summary": "어드민 신규 이벤트 캠페인 생성",
        "tags": ["admin"],
        "public": False,
        "responses": {"201": {"description": "Event campaign created"}},
    },
    {
        "path": "/admin/events/{id}",
        "method": "patch",
        "summary": "어드민 이벤트 캠페인 수정 및 ON/OFF 토글",
        "tags": ["admin"],
        "public": False,
        "responses": {"200": {"description": "Event campaign updated"}},
    },
    {
        "path": "/admin/events/{id}",
        "method": "delete",
        "summary": "어드민 이벤트 캠페인 삭제",
        "tags": ["admin"],
        "public": False,
        "responses": {"200": {"description": "Event campaign deleted"}},
    },
    {
        "path": "/admin/events/{id}/duplicate",
        "method": "post",
        "summary": "어드민 기존 이벤트 캠페인 복제 생성",
        "tags": ["admin"],
        "public": False,
        "responses": {"201": {"description": "Event campaign duplicated"}},
    },
    {
        "path": "/admin/events/{id}/simulate",
        "method": "post",
        "summary": "어드민 이벤트 동작 시뮬레이션 테스트",
        "tags": ["admin"],
        "public": False,
        "responses": {"201": {"description": "Simulation result"}},
    },
    {
        "path": "/admin/events/{id}/reset-progress",
        "method": "post",
        "summary": "어드민 특정 이벤트 참여·소진 현황 초기화",
        "tags": ["admin"],
        "public": False,
        "responses": {"201": {"description": "Campaign progress reset"}},
    },
    {
        "path": "/admin/events/reset-all-progress",
        "method": "post",
        "summary": "어드민 전체 이벤트 참여·소진 현황 초기화",
        "tags": ["admin"],
        "public": False,
        "responses": {"201": {"description": "All campaign progress reset"}},
    },
    {
        "path": "/store/giftishow/products",
        "method": "get",
        "summary": "기프티쇼 비즈 모바일 기프티콘 교환 상품 목록 조회",
        "tags": ["giftishow"],
        "public": True,
        "responses": {"200": {"description": "Visible Giftishow products"}},
    },
    {
        "path": "/store/giftishow/exchange",
        "method": "post",
        "summary": "무료 꿀떡 전용 기프티쇼 비즈 모바일 쿠폰 교환",
        "tags": ["giftishow"],
        "public": False,
        "responses": {"200": {"description": "Coupon issued"}},
    },
    {
        "path": "/store/giftishow/orders/me",
        "method": "get",
        "summary": "내 기프티콘 교환 및 발송 내역 조회",
        "tags": ["giftishow"],
        "public": False,
        "responses": {"200": {"description": "My Giftishow orders"}},
    },
    {
        "path": "/admin/giftishow/config",
        "method": "get",
        "summary": "기프티쇼 비즈 API 설정 조회 (마스킹)",
        "tags": ["giftishow"],
        "public": False,
        "responses": {"200": {"description": "Giftishow config"}},
    },
    {
        "path": "/admin/giftishow/config",
        "method": "put",
        "summary": "기프티쇼 비즈 API 키 및 운영 모드(MOCK/LIVE) 저장",
        "tags": ["giftishow"],
        "public": False,
        "responses": {"200": {"description": "Giftishow config updated"}},
    },
    {
        "path": "/admin/giftishow/config/test",
        "method": "post",
        "summary": "기프티쇼 비즈 API 연결 테스트 (비즈머니 조회)",
        "tags": ["giftishow"],
        "public": False,
        "responses": {"200": {"description": "Giftishow connection test result"}},
    },
    {
        "path": "/admin/giftishow/products",
        "method": "get",
        "summary": "관리자 기프티쇼 비즈 상품 전체 조회",
        "tags": ["giftishow"],
        "public": False,
        "responses": {"200": {"description": "All Giftishow products"}},
    },
    {
        "path": "/admin/giftishow/products/sync",
        "method": "post",
        "summary": "기프티쇼 비즈 상품 카탈로그 동기화",
        "tags": ["giftishow"],
        "public": False,
        "responses": {"200": {"description": "Synced"}},
    },
    {
        "path": "/admin/giftishow/products/{id}",
        "method": "patch",
        "summary": "기프티쇼 비즈 상품 노출 ON/OFF 및 가격 수정",
        "tags": ["giftishow"],
        "public": False,
        "responses": {"200": {"description": "Updated"}},
    },
    {
        "path": "/admin/giftishow/bizmoney",
        "method": "get",
        "summary": "기프티쇼 비즈머니 예치금 잔액 조회",
        "tags": ["giftishow"],
        "public": False,
        "responses": {"200": {"description": "BizMoney balance"}},
    },
    {
        "path": "/admin/giftishow/orders",
        "method": "get",
        "summary": "기프티쇼 비즈 발송 이력 조회",
        "tags": ["giftishow"],
        "public": False,
        "responses": {"200": {"description": "Giftishow order logs"}},
    },
    {
        "path": "/admin/giftishow/orders/{id}/resend",
        "method": "post",
        "summary": "기프티쇼 비즈 쿠폰 재발송",
        "tags": ["giftishow"],
        "public": False,
        "responses": {"200": {"description": "Coupon resent"}},
    },
    {
        "path": "/admin/partners",
        "method": "get",
        "summary": "계약 파트너(스트리머·입점사) 목록 및 승인 상태 조회",
        "tags": ["admin"],
        "public": False,
        "responses": {"200": {"description": "Partner list"}},
    },
    {
        "path": "/admin/partners/{userId}/approval",
        "method": "patch",
        "summary": "파트너 계약 승인/반려 및 개별 정산율 설정",
        "tags": ["admin"],
        "public": False,
        "responses": {"200": {"description": "Partner approval updated"}},
    },
]

security_schemes = {
    "bearerAuth": {
        "type": "http",
        "scheme": "bearer",
        "bearerFormat": "JWT",
    }
}

openapi = {
    "openapi": "3.1.0",
    "info": {
        "title": "tok-friends API",
        "version": "1.0.0",
        "description": "Auto-generated contract based on NestJS controllers.",
    },
    "servers": [
        {"url": "https://api.tokfriends.app", "description": "Production (example)"},
        {"url": "http://localhost:4000", "description": "Local"},
    ],
    "components": {
        "schemas": components["schemas"],
        "securitySchemes": security_schemes,
    },
    "paths": {},
}

contract_endpoints = []
for ep in endpoints:
    path_item = openapi["paths"].setdefault(ep["path"], {})
    op = {
        "summary": ep.get("summary"),
        "tags": ep.get("tags"),
        "responses": ep.get("responses", {}),
    }
    if not ep.get("public", False):
        op["security"] = [{"bearerAuth": []}]
    if "requestBody" in ep:
        schema = ep["requestBody"].get("schema", {"type": "object"})
        op["requestBody"] = {
            "required": True,
            "content": {"application/json": {"schema": schema}},
        }
    if "aliases" in ep:
        op["description"] = (op.get("description") or "") + f" Aliases: {', '.join(ep['aliases'])}."
    method = ep["method"].lower()
    path_item[method] = op

    contract_endpoints.append({
        "path": ep["path"],
        "method": ep["method"].upper(),
        "summary": ep.get("summary"),
        "tags": ep.get("tags"),
        "public": ep.get("public", False),
        "aliases": ep.get("aliases", []),
        "requestSchema": ep.get("requestBody", {}).get("schema"),
        "responses": ep.get("responses"),
    })

metadata = {
    "generatedAt": datetime.utcnow().isoformat() + "Z",
    "endpointCount": len(contract_endpoints),
    "authentication": {
        "default": "bearer",
        "publicEndpoints": [ep["path"] for ep in contract_endpoints if ep["public"]],
    },
}

api_contract = {
    "metadata": metadata,
    "components": components,
    "endpoints": contract_endpoints,
}

import os
out_dir = os.path.dirname(os.path.abspath(__file__))

with open(os.path.join(out_dir, "api-contract.json"), "w", encoding="utf-8") as f:
    json.dump(api_contract, f, ensure_ascii=False, indent=2)

with open(os.path.join(out_dir, "openapi.yaml"), "w", encoding="utf-8") as f:
    f.write(to_yaml(openapi))

print("Generated contract for", len(contract_endpoints), "endpoints")
