import re
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.database import SessionLocal
from app.main import app
from app.seed import reset_database_clean


def _reset_db():
    db = SessionLocal()
    reset_database_clean(db)


def _login(client: TestClient, email: str, password: str) -> tuple[str, dict]:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, f"Login failed for {email}: {res.text}"
    data = res.json()
    return data["access_token"], data["user"]


def _auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_full_workflow_and_security_isolation():
    _reset_db()

    with TestClient(app) as client:
        # ------------------------------------------------------------------
        # Verify clean startup: NO pre-seeded demo companies/RFQs, only Admin
        # ------------------------------------------------------------------
        pub = client.get("/api/public/info")
        assert pub.status_code == 200
        pub_json = pub.json()
        assert "rfqs" not in pub_json and "quotes" not in pub_json and "companies" not in pub_json

        admin_token, _ = _login(client, "admin@eprocure.vn", "Admin@123")
        assert client.get("/api/admin/companies", headers=_auth(admin_token)).json() == []

        # ------------------------------------------------------------------
        # Register Buyer 1 (An Việt), Buyer 2 (Sài Gòn Xanh), and 3 Suppliers
        # ------------------------------------------------------------------
        b1_reg = client.post(
            "/api/auth/register/buyer",
            json={
                "company_name": "Công ty TNHH Sản Xuất An Việt",
                "tax_code": "0108912345",
                "address": "KCN Tân Bình, TP.HCM",
                "contact_name": "Nguyễn Minh Quân",
                "email": "giamdoc@anviet.vn",
                "phone": "02838152244",
                "password": "Password@123",
            },
        )
        assert b1_reg.status_code == 201
        anviet_approver_token = b1_reg.json()["access_token"]
        assert b1_reg.json()["user"]["status"] == "pending"

        # Unverified account MUST be blocked from all business endpoints (Section 3B)
        assert client.get("/api/buyer/dashboard", headers=_auth(anviet_approver_token)).status_code == 403
        assert client.get("/api/buyer/rfqs", headers=_auth(anviet_approver_token)).status_code == 403
        assert client.get("/api/buyer/suppliers", headers=_auth(anviet_approver_token)).status_code == 403

        b2_reg = client.post(
            "/api/auth/register/buyer",
            json={
                "company_name": "Công ty CP Thực Phẩm Sài Gòn Xanh",
                "tax_code": "0309988776",
                "address": "KCN Hiệp Phước, TP.HCM",
                "contact_name": "Đặng Quốc Hưng",
                "email": "buyer@saigonxanh.vn",
                "phone": "02838736600",
                "password": "Password@123",
            },
        )
        assert b2_reg.status_code == 201

        suppliers_spec = [
            ("Công ty CP Bao Bì Minh Phát", "0314567891", "sales@minhphat.vn", 28000, 5, "Công nợ 30 ngày sau nghiệm thu"),
            ("Công ty TNHH Bao Bì Hoàng Gia", "0316789123", "kinhdoanh@hoanggia-pack.vn", 30500, 3, "Công nợ 30 ngày"),
            ("Công ty TNHH MTV Carton Đại Nam", "0318899001", "baogia@dainamcarton.vn", 26500, 10, "Đặt cọc 50% trước, 50% khi giao"),
        ]
        for name, tax, email, *_ in suppliers_spec:
            s_reg = client.post(
                "/api/auth/register/supplier",
                json={
                    "company_name": name,
                    "tax_code": tax,
                    "address": "TP.HCM",
                    "contact_name": "Đại diện kinh doanh",
                    "email": email,
                    "phone": "02837658899",
                    "password": "Password@123",
                    "category": "Bao bì & Thùng carton",
                    "products_services": "Thùng carton 3–5 lớp",
                    "capabilities": "Công suất 100.000 thùng/tháng",
                    "certifications_summary": "ISO 9001:2015",
                },
            )
            assert s_reg.status_code == 201
            # Pending supplier blocked from business APIs
            assert client.get("/api/supplier/rfqs", headers=_auth(s_reg.json()["access_token"])).status_code == 403

        # ------------------------------------------------------------------
        # Admin verifies & approves all registered companies (no passwords exposed)
        # ------------------------------------------------------------------
        users_res = client.get("/api/admin/users", headers=_auth(admin_token))
        assert users_res.status_code == 200
        for u in users_res.json():
            assert "password" not in u and "password_hash" not in u

        pending_companies = client.get("/api/admin/companies?status=pending", headers=_auth(admin_token)).json()
        assert len(pending_companies) == 5
        for c in pending_companies:
            ap = client.post(f"/api/admin/companies/{c['id']}/approve", headers=_auth(admin_token))
            assert ap.status_code == 200

        # Buyer 1 Approver adds a Buyer Staff user to verify Segregation of Duties
        anviet_approver_token, _ = _login(client, "giamdoc@anviet.vn", "Password@123")
        staff_res = client.post(
            "/api/buyer/team",
            headers=_auth(anviet_approver_token),
            json={
                "full_name": "Trần Thu Hà",
                "email": "muahang@anviet.vn",
                "phone": "0903111333",
                "password": "Password@123",
                "buyer_permission": "staff",
            },
        )
        assert staff_res.status_code == 201
        anviet_staff_user = staff_res.json()
        anviet_staff_token, _ = _login(client, "muahang@anviet.vn", "Password@123")

        # Buyer 2 creates a private RFQ (must stay invisible to Buyer 1 & uninvited Suppliers)
        sgx_token, _ = _login(client, "buyer@saigonxanh.vn", "Password@123")
        deadline = (datetime.now(timezone.utc) + timedelta(days=7)).isoformat()
        sgx_rfq = client.post(
            "/api/buyer/rfqs",
            headers=_auth(sgx_token),
            json={
                "title": "RFQ nội bộ Sài Gòn Xanh",
                "category": "Vật tư công nghiệp",
                "item_name": "Màng bọc PE",
                "specifications": "17 mic",
                "quantity": 100,
                "unit": "cuộn",
                "delivery_location": "Nhà Bè, TP.HCM",
                "quote_deadline": deadline,
                "supplier_company_ids": [],
            },
        )
        assert sgx_rfq.status_code == 201
        sgx_rfq_id = sgx_rfq.json()["id"]

        # Multi-tenant isolation check: An Việt cannot see Sài Gòn Xanh's RFQ
        assert client.get("/api/buyer/rfqs", headers=_auth(anviet_staff_token)).json() == []
        assert client.get(f"/api/buyer/rfqs/{sgx_rfq_id}", headers=_auth(anviet_staff_token)).status_code == 404

        # ------------------------------------------------------------------
        # Buyer An Việt creates PR (500 thùng carton), RFQ, invites 3 Suppliers
        # ------------------------------------------------------------------
        pr_res = client.post(
            "/api/buyer/prs",
            headers=_auth(anviet_staff_token),
            json={
                "title": "Yêu cầu mua 500 thùng carton 5 lớp",
                "category": "Bao bì & Thùng carton",
                "item_name": "Thùng carton 5 lớp sóng BC 60x40x40cm",
                "specifications": "Giấy Kraft 5 lớp chịu lực >= 25kg",
                "quantity": 500,
                "unit": "thùng",
                "delivery_location": "KCN Tân Bình, TP.HCM",
                "target_budget": 15000000,
                "conditions": "VAT 8%, giao tận kho",
            },
        )
        assert pr_res.status_code == 201
        pr_id = pr_res.json()["id"]

        carton_suppliers = client.get(
            "/api/buyer/suppliers?category=Bao+bì+%26+Thùng+carton",
            headers=_auth(anviet_staff_token),
        ).json()
        assert len(carton_suppliers) == 3

        rfq_res = client.post(
            "/api/buyer/rfqs",
            headers=_auth(anviet_staff_token),
            json={
                "pr_id": pr_id,
                "title": "RFQ 500 thùng carton An Việt",
                "category": "Bao bì & Thùng carton",
                "item_name": "Thùng carton 5 lớp sóng BC 60x40x40cm",
                "specifications": "Giấy Kraft 5 lớp chịu lực >= 25kg",
                "quantity": 500,
                "unit": "thùng",
                "delivery_location": "KCN Tân Bình, TP.HCM",
                "quote_deadline": deadline,
                "conditions": "VAT 8%, giao tận kho",
                "target_budget": 15000000,
                "show_budget_to_suppliers": False,
                "is_supplier_list_public": False,
                "supplier_company_ids": [s["id"] for s in carton_suppliers],
            },
        )
        assert rfq_res.status_code == 201
        rfq_id = rfq_res.json()["id"]

        # Buyer attaches RFQ technical spec file; invited supplier can download, unrelated buyer blocked (403)
        rfq_doc = client.post(
            "/api/files/upload",
            headers=_auth(anviet_staff_token),
            data={"entity_type": "rfq_attachment", "entity_id": str(rfq_id)},
            files={"file": ("quy_cach_carton.txt", b"Carton 5 lop song BC", "text/plain")},
        )
        assert rfq_doc.status_code == 201
        rfq_doc_id = rfq_doc.json()["id"]
        assert client.get(f"/api/files/{rfq_doc_id}/download", headers=_auth(sgx_token)).status_code == 403

        # ------------------------------------------------------------------
        # 3 Suppliers submit confidential quotes & private messages
        # ------------------------------------------------------------------
        uploaded_file_ids = {}
        supplier_tokens = {}
        valid_until = (datetime.now(timezone.utc) + timedelta(days=20)).isoformat()

        for _, _, email, unit_price, days, payment in suppliers_spec:
            tok, _ = _login(client, email, "Password@123")
            supplier_tokens[email] = tok

            # Cannot access uninvited Sài Gòn Xanh RFQ
            assert client.get(f"/api/supplier/rfqs/{sgx_rfq_id}", headers=_auth(tok)).status_code == 403

            rfq_view = client.get(f"/api/supplier/rfqs/{rfq_id}", headers=_auth(tok))
            assert rfq_view.status_code == 200
            assert rfq_view.json()["target_budget"] is None
            assert rfq_view.json()["public_invited_suppliers"] is None

            up = client.post(
                "/api/files/upload",
                headers=_auth(tok),
                data={"entity_type": "quote_attachment"},
                files={"file": ("quote.txt", f"Quote from {email}".encode("utf-8"), "text/plain")},
            )
            assert up.status_code == 201
            fid = up.json()["id"]
            uploaded_file_ids[email] = fid

            msg_res = client.post(
                f"/api/rfqs/{rfq_id}/messages",
                headers=_auth(tok),
                json={"content": f"Câu hỏi làm rõ từ {email}"},
            )
            assert msg_res.status_code == 201

            q_res = client.post(
                f"/api/supplier/rfqs/{rfq_id}/quote",
                headers=_auth(tok),
                json={
                    "unit_price": unit_price,
                    "quantity": 500,
                    "delivery_days": days,
                    "payment_terms": payment,
                    "valid_until": valid_until,
                    "notes": f"Báo giá từ {email}",
                    "attachment_ids": [fid],
                },
            )
            assert q_res.status_code == 201

        # Cross-supplier & cross-buyer confidentiality checks
        assert (
            client.get(
                f"/api/files/{uploaded_file_ids['kinhdoanh@hoanggia-pack.vn']}/download",
                headers=_auth(supplier_tokens["sales@minhphat.vn"]),
            ).status_code
            == 403
        )
        assert (
            client.get(
                f"/api/files/{uploaded_file_ids['sales@minhphat.vn']}/download",
                headers=_auth(sgx_token),
            ).status_code
            == 403
        )
        assert (
            client.get(
                f"/api/files/{uploaded_file_ids['kinhdoanh@hoanggia-pack.vn']}/download",
                headers=_auth(anviet_staff_token),
            ).status_code
            == 200
        )

        mp_msgs = client.get(
            f"/api/rfqs/{rfq_id}/messages", headers=_auth(supplier_tokens["sales@minhphat.vn"])
        ).json()["messages"]
        assert len(mp_msgs) == 1 and "sales@minhphat.vn" in mp_msgs[0]["content"]

        # ------------------------------------------------------------------
        # Buyer compares quotes, runs AI analysis (including custom profile), Approval RBAC, PO issuance
        # ------------------------------------------------------------------
        ai_speed = client.post(f"/api/buyer/rfqs/{rfq_id}/ai-analyze?profile=speed_focused", headers=_auth(anviet_staff_token))
        assert ai_speed.status_code == 200
        assert ai_speed.json()["profile"] == "speed_focused"

        ai_res = client.post(f"/api/buyer/rfqs/{rfq_id}/ai-analyze?profile=balanced", headers=_auth(anviet_staff_token))
        assert ai_res.status_code == 200
        recommended_quote_id = ai_res.json()["recommended_quote_id"]

        sub_ap = client.post(
            f"/api/buyer/rfqs/{rfq_id}/approvals",
            headers=_auth(anviet_staff_token),
            json={"quote_id": recommended_quote_id, "request_note": "Đề xuất chọn NCC tối ưu.", "include_ai_summary": True},
        )
        assert sub_ap.status_code == 201
        approval_id = sub_ap.json()["id"]

        # Staff blocked from approving or issuing PO
        assert (
            client.post(f"/api/buyer/approvals/{approval_id}/approve", headers=_auth(anviet_staff_token), json={}).status_code
            == 403
        )
        assert client.post("/api/buyer/pos", headers=_auth(anviet_staff_token), json={"rfq_id": rfq_id}).status_code == 403

        # Approver approves & issues PO
        assert (
            client.post(
                f"/api/buyer/approvals/{approval_id}/approve",
                headers=_auth(anviet_approver_token),
                json={"review_note": "Đồng ý phê duyệt."},
            ).status_code
            == 200
        )
        po_res = client.post("/api/buyer/pos", headers=_auth(anviet_approver_token), json={"rfq_id": rfq_id})
        assert po_res.status_code == 201
        po = po_res.json()

        # Winning supplier sees PO (with full supplier MST/address) and confirms
        won = 0
        for _, tok in supplier_tokens.items():
            s_pos = client.get("/api/supplier/pos", headers=_auth(tok)).json()
            if s_pos:
                won += 1
                assert s_pos[0]["po_code"] == po["po_code"]
                assert s_pos[0]["supplier_tax_code"]
                assert s_pos[0]["supplier_address"]
                assert (
                    client.patch(
                        f"/api/supplier/pos/{s_pos[0]['id']}/status",
                        headers=_auth(tok),
                        json={"status": "confirmed"},
                    ).status_code
                    == 200
                )
        assert won == 1

        # Dashboard & Audit Log verification
        dash = client.get("/api/buyer/dashboard", headers=_auth(anviet_approver_token)).json()
        assert dash["kpis"]["total_rfqs"] == 1
        assert dash["kpis"]["total_quotes_received"] == 3
        assert dash["kpis"]["supplier_response_rate"] == 100.0
        assert dash["kpis"]["total_pos"] == 1

        audit_actions = {l["action"] for l in client.get("/api/admin/audit-logs?limit=200", headers=_auth(admin_token)).json()}
        for act in ["login", "register_company", "approve_company", "create_pr", "create_rfq", "submit_quote", "download_document", "run_ai_analysis", "submit_approval", "approve_quote", "issue_po", "update_po_status"]:
            assert act in audit_actions

        # Forgot password & Lock revocation check
        fp = client.post("/api/auth/forgot-password", json={"email": "muahang@anviet.vn"})
        assert fp.status_code == 200
        rp = client.post("/api/auth/reset-password", json={"token": fp.json()["demo_reset_token"], "new_password": "NewPassword@123"})
        assert rp.status_code == 200
        new_tok, _ = _login(client, "muahang@anviet.vn", "NewPassword@123")
        assert client.post(f"/api/admin/users/{anviet_staff_user['id']}/lock", headers=_auth(admin_token), json={"reason": "Lock test"}).status_code == 200
        assert client.get("/api/buyer/rfqs", headers=_auth(new_tok)).status_code == 403

    # Restore clean Admin-only database
    _reset_db()


def test_single_server_spa_and_api_routing():
    with TestClient(app) as client:
        health = client.get("/api/health")
        assert health.status_code == 200
        assert health.json()["frontend_bundled"] is True

        home = client.get("/")
        assert home.status_code == 200
        assert "text/html" in home.headers.get("content-type", "")
        assert '<div id="root">' in home.text

        js_match = re.search(r'src="(/assets/[^"]+\.js)"', home.text)
        css_match = re.search(r'href="(/assets/[^"]+\.css)"', home.text)
        assert js_match and css_match
        js_res = client.get(js_match.group(1))
        assert js_res.status_code == 200
        assert "javascript" in js_res.headers.get("content-type", "")
        css_res = client.get(css_match.group(1))
        assert css_res.status_code == 200
        assert "text/css" in css_res.headers.get("content-type", "")

        deep = client.get("/buyer/rfqs/999")
        assert deep.status_code == 200
        assert '<div id="root">' in deep.text

        api_404 = client.get("/api/does-not-exist")
        assert api_404.status_code == 404
        assert "application/json" in api_404.headers.get("content-type", "")
