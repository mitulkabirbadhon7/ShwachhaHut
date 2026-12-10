# Frontend–Backend Integration Dependencies

## Phase 8.1 — Buyer Appeals (`/buyer/appeals`)

### Verified Backend Contracts (`backend/app/api.py`, `backend/app/schemas.py`, `backend/app/models.py`)

| Capability | Endpoint | Auth / Role | Scope & Verified Fields | Frontend Usage |
| --- | --- | --- | --- | --- |
| Retrieve buyer notifications | `GET /api/v1/notifications` | Any authenticated user (filtered to `Notification.user_id == user.id`) | Returns `NotificationItem[]`: `{ id, user_id, title, message, read_at, created_at }` (newest 100) | `apiClient.getNotifications` / `apiClient.getAlerts('notifications')` in `src/pages/buyer/Appeals.tsx` & `AppealModal.tsx` |
| Mark notification as read | `POST /api/v1/notifications/{notification_id}/read` | Notification owner only (`404` otherwise) | Returns `{ id, read_at }` | `apiClient.markNotificationRead` in `src/pages/buyer/Appeals.tsx` |
| Submit appeal on a resolved moderation case | `POST /api/v1/moderation/cases/{case_id}/appeal` | Transaction participant (`user.id in {farmer_id, buyer_id}`), case `status == 'resolved'`, single appeal per case | Payload (`AppealCreate`): `{ reason: string (10..4000 chars) }` (`201 Created`: `CaseAppeal`); `403` non-participant, `404` case not found, `409` unresolved/duplicate appeal | `apiClient.postAppeal` via `usePostAppealMutation` in `src/pages/buyer/Appeals.tsx` |

### Missing Backend Dependencies Blocking Full End-to-End Buyer Appeals

1. **Buyer-accessible Appeals List API (`GET /appeals` or buyer-scoped moderation cases)**
   - **Feature Name:** Buyer Appeals List
   - **Missing API or Capability:** No GET endpoint returns appeals submitted by the authenticated buyer. (`GET /api/v1/moderation/cases` is restricted to `moderator` and `admin` roles via `require_roles("moderator", "admin")` and returns `403` for `buyer`.)
   - **Required Purpose:** Allow buyers on `/buyer/appeals` to retrieve their submitted appeals, status (`pending`, `upheld`, `rejected`), submission timestamp, and moderator `decision_reason`.
   - **Expected Request Information:** Authenticated `GET` with bearer token scoped by server to `CaseAppeal.appellant_id == current_user.id` (no query params required).
   - **Expected Response Information:** Array of `Appeal` records (`id`, `case_id`, `appellant_id`, `reason`, `status`, `decision_reason`, `reviewed_at`, `created_at`).
   - **Authorization Requirements:** `buyer` (or participant) scoped strictly to own appeals (`appellant_id == current_user.id`).
   - **Current Frontend Limitation:** `/buyer/appeals` displays an explicit unavailable notice (`appealsUnavailableTitle`) explaining historical appeals cannot yet be fetched from the backend, and only renders appeals returned by confirmed `201` submissions during the active session.
   - **Backend Developer Action Required:** Add a buyer/participant-scoped `GET /appeals` (or `/moderation/appeals/me`) endpoint filtered strictly by `current_user.id`.

2. **Structured `case_id` / Appealable Case Reference on Buyer-Accessible Alerts**
   - **Feature Name:** New Appeal Alert Selector & Submission Linkage
   - **Missing API or Capability:** `GET /api/v1/moderation/radar` rejects buyers with `403`, `GET /api/v1/moderation/cases` rejects buyers with `403`, and `GET /api/v1/notifications` returns text-only `NotificationItem` records without a structured `case_id` or `moderation_case_id` field.
   - **Required Purpose:** Enable the modal Alert Selector to link a buyer-authorized alert directly to its appealable `case_id` required by `POST /api/v1/moderation/cases/{case_id}/appeal`.
   - **Expected Request Information:** Authenticated buyer `GET /notifications` or buyer-scoped `GET /moderation/cases/my`.
   - **Expected Response Information:** Include structured `case_id` / `moderation_case_id` (and case status/eligibility) on case-related alerts addressed strictly to `user_id == current_user.id`.
   - **Authorization Requirements:** Must return only alerts/cases where `current_user.id` is a verified participant.
   - **Current Frontend Limitation:** `AppealModal.tsx` calls `apiClient.getAlerts('notifications')` cleanly, and intentionally blocks submission with a Bangla notice whenever a notification lacks a structured `case_id`, rather than guessing IDs or calling `POST /moderation/cases/{notification.id}/appeal`.
   - **Backend Developer Action Required:** Expose structured `case_id` and case status on participant-scoped alerts/cases.

3. **Appeal Attachment Support**
   - **Feature Name:** Optional Appeal Attachment
   - **Missing API or Capability:** Confirmed contract `AppealCreate` accepts JSON `{ reason }` only; `POST /moderation/cases/{case_id}/evidence-files` only accepts uploads while `case.status in {"open", "reviewing"}` (before resolution), whereas appeals require `case.status == "resolved"`.
   - **Backend Developer Action Required:** Keep read-only notice on appeal submission unless post-resolution appeal attachments are added.

---

## Phase 8.2 — Bulk CSV Upload

5. **Backend Contract Status (`POST /api/v1/lots/bulk/preview` & `POST /api/v1/lots/bulk/confirm`)**
   - **Frontend Status:** Implemented in `src/pages/farmer/BulkUpload.tsx` and `src/pages/farmer/bulkUploadUtils.ts` at route `/farmer/bulk`.
   - **Backend Contract Verified:** Both endpoints exist in `backend/app/api.py`:
     - `POST /lots/bulk/preview` requires role `farmer`, multipart `file` (`<= 2 MB`, UTF-8 CSV, required headers `buyer_phone, crop, quantity_kg, price_per_kg, district, upazila, sale_date`, optional `notes`, max `500` non-empty rows), returning `{ batch_id, expires_at, row_count, valid_count, invalid_count, rows }`.
     - `POST /lots/bulk/confirm` requires role `farmer` and `{ batch_id }`, creating pending sale transactions for valid rows and returning `{ batch_id, created_count, invalid_count, transaction_ids, status: "pending_buyer_confirmation" }`.
   - **Role Note:** Because bulk lot preview/confirm in the backend creates farmer sale records (`require_roles("farmer")`), the page is scoped exclusively to `/farmer/bulk` under `allowedRoles={['farmer']}` rather than buyer routes. If buyer bulk upload is added later, a dedicated backend buyer bulk endpoint must be implemented first.
