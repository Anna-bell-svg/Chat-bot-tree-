# Security Spec — Nhãn Xanh Firestore Rules

## 1. Data Invariants
- Collection `/screening_submissions/{submissionId}` is **strictly write-only (`create`)** for field contributors so farmers do not need login credentials while preventing anyone from browsing, scraping, editing, or deleting contributed data.
- `submissionId` must match `^[a-zA-Z0-9_\-]+$` with length `1..128`.
- `consentGiven` must strictly be boolean `true` and `isSample` must strictly be boolean `false`.
- `createdAt` must strictly equal `request.time` (server timestamp).
- No unexpected shadow keys are permitted (`keys().hasAll(...) && keys().hasOnly(...)`).
- Every string, array, map, and number is strictly bounded to prevent denial-of-wallet/1MB-poisoning attacks.
- `previewDataUrl` (optional, omitted on follow-up/cross-check updates) must be a valid JPEG base64 data URI and strictly `<= 105000` characters (~78 KB binary max).
- No PII (`email`, `phone`, `address`, `name`) is collected or permitted in any document.
- No `read`, `list`, `update`, or `delete` access is allowed from clients; the project owner reviews data directly in the Firebase Console.

## 2. Dirty Dozen Adversarial Payloads (all MUST return PERMISSION_DENIED)
1. **Unconsented upload**: `consentGiven: false` on `create`.
2. **Sample pollution**: `isSample: true` on `create`.
3. **Shadow/ghost field**: Extra field `isVerified: true` or `adminNote: "hacked"`.
4. **Client-spoofed timestamp**: `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()`.
5. **Poisoned document ID**: `submissionId` containing spaces, special chars, or >128 chars.
6. **Oversized image blob**: `previewDataUrl` > 105000 characters (e.g. 900 KB raw image).
7. **Malformed data URL**: `previewDataUrl: "https://evil.example/a.jpg"` or `"data:text/html;base64,..."`.
8. **Invalid class label**: `label: "unknown_disease"`.
9. **Out-of-range confidence**: `confidence: 1.5` or `confidence: -0.1` or `"95%"`.
10. **Unbounded observations array**: `observations` containing 7+ elements or non-string first element or >280 chars.
11. **Public read/list scraping**: `getDoc` or `getDocs` on `/screening_submissions`.
12. **Tampering existing record**: `updateDoc` or `deleteDoc` on `/screening_submissions/{submissionId}`.
