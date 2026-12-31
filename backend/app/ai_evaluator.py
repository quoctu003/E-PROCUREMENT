"""
AI Quote Evaluation Assistant (Simulated / Prototype Engine).
Follows Sections 3D & 5 strictly:
- Analyzes 4 criteria: Price, Delivery Time, Payment Terms, Supplier History/Rating.
- Clearly labeled as simulated AI ("AI Mô phỏng").
- Provides structured commentary & recommendation only; final supplier selection
  and approval ALWAYS belong to the authorized human decision-maker.
"""
from datetime import datetime, timezone
from typing import Any, Dict, List

from sqlalchemy.orm import Session

from app.models import Company, PurchaseOrder, Quote, RFQ, SupplierEvaluation


DEFAULT_WEIGHTS = {
    "price": 0.40,
    "delivery": 0.25,
    "payment": 0.15,
    "history": 0.20,
}

WEIGHT_PROFILES = {
    "balanced": {
        "label": "Cân bằng chuẩn (Giá 40% • Giao hàng 25% • Thanh toán 15% • Lịch sử 20%)",
        "weights": {"price": 0.40, "delivery": 0.25, "payment": 0.15, "history": 0.20},
    },
    "cost_focused": {
        "label": "Ưu tiên tối ưu chi phí (Giá 55% • Giao hàng 15% • Thanh toán 15% • Lịch sử 15%)",
        "weights": {"price": 0.55, "delivery": 0.15, "payment": 0.15, "history": 0.15},
    },
    "speed_focused": {
        "label": "Ưu tiên tiến độ gấp (Giá 25% • Giao hàng 45% • Thanh toán 10% • Lịch sử 20%)",
        "weights": {"price": 0.25, "delivery": 0.45, "payment": 0.10, "history": 0.20},
    },
}


def _score_payment_terms(payment_terms: str) -> tuple[float, str]:
    text = (payment_terms or "").lower()
    if any(k in text for k in ["60 ngày", "net 60", "công nợ 60"]):
        return 100.0, "Điều khoản công nợ 60 ngày rất có lợi cho dòng tiền doanh nghiệp."
    if any(k in text for k in ["45 ngày", "net 45", "công nợ 45"]):
        return 95.0, "Điều khoản công nợ 45 ngày rất thuận lợi cho dòng tiền."
    if any(k in text for k in ["30 ngày", "net 30", "công nợ 30"]):
        return 90.0, "Điều khoản công nợ 30 ngày thuận lợi, chuẩn B2B."
    if any(k in text for k in ["15 ngày", "net 15", "công nợ 15", "20 ngày"]):
        return 78.0, "Điều khoản công nợ 15–20 ngày ở mức khá tốt."
    if any(k in text for k in ["sau khi giao", "khi nhận hàng", "cod", "nghiệm thu"]):
        return 72.0, "Thanh toán khi giao/nghiệm thu — an toàn nhưng áp lực dòng tiền ngắn hạn."
    if any(k in text for k in ["30%", "đặt cọc 30", "tạm ứng 30"]):
        return 62.0, "Yêu cầu tạm ứng 30%, chấp nhận được nhưng kém linh hoạt hơn công nợ."
    if any(k in text for k in ["50%", "đặt cọc 50", "tạm ứng 50"]):
        return 48.0, "Yêu cầu đặt cọc 50% trước — rủi ro dòng tiền cao hơn."
    if any(k in text for k in ["100% trước", "trả trước 100", "thanh toán trước"]):
        return 30.0, "Yêu cầu thanh toán trước 100% — bất lợi về dòng tiền và rủi ro giao hàng."
    return 65.0, "Điều khoản thanh toán ở mức trung bình, cần xác nhận rõ trước khi phát hành PO."


def get_supplier_history_metrics(db: Session, supplier: Company) -> Dict[str, Any]:
    evals = (
        db.query(SupplierEvaluation)
        .filter(SupplierEvaluation.supplier_company_id == supplier.id)
        .all()
    )
    completed_pos = (
        db.query(PurchaseOrder)
        .filter(
            PurchaseOrder.supplier_company_id == supplier.id,
            PurchaseOrder.status.in_(["delivered", "completed"]),
        )
        .count()
    )

    if evals:
        avg_eval = sum(e.overall_score for e in evals) / len(evals)
        on_time_eval = (sum(1 for e in evals if e.on_time_delivery) / len(evals)) * 100.0
        if supplier.base_rating > 0:
            rating = round((supplier.base_rating + avg_eval) / 2.0, 2)
            on_time_rate = round((supplier.base_on_time_rate + on_time_eval) / 2.0, 1)
        else:
            rating = round(avg_eval, 2)
            on_time_rate = round(on_time_eval, 1)
    else:
        rating = round(supplier.base_rating or 3.8, 2)
        on_time_rate = round(supplier.base_on_time_rate or 85.0, 1)

    total_orders = (supplier.base_completed_orders or 0) + completed_pos
    has_cert = bool(supplier.certifications_summary and supplier.certifications_summary.strip())

    # Convert rating (0-5) and on_time_rate (0-100) into a 0-100 history score
    rating_score = min(100.0, max(0.0, (rating / 5.0) * 100.0))
    cert_bonus = 4.0 if has_cert else 0.0
    history_score = min(100.0, round(rating_score * 0.65 + on_time_rate * 0.35 + cert_bonus, 1))

    return {
        "rating": rating,
        "on_time_rate": on_time_rate,
        "completed_orders": total_orders,
        "has_certifications": has_cert,
        "history_score": history_score,
        "is_historical_demo_baseline": len(evals) == 0 and (supplier.base_completed_orders or 0) > 0,
    }


def analyze_rfq_quotes(
    db: Session,
    rfq: RFQ,
    quotes: List[Quote],
    profile: str = "balanced",
) -> Dict[str, Any]:
    prof = WEIGHT_PROFILES.get(profile) or WEIGHT_PROFILES["balanced"]
    weights = prof["weights"]
    profile_key = profile if profile in WEIGHT_PROFILES else "balanced"

    if not quotes:
        return {
            "is_simulated": True,
            "profile": profile_key,
            "profile_label": prof["label"],
            "simulation_label": "AI Hỗ trợ phân tích (Mô phỏng)",
            "disclaimer": "AI chỉ hỗ trợ phân tích dữ liệu báo giá; quyết định chọn nhà cung cấp và phê duyệt cuối cùng do người có thẩm quyền thực hiện.",
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "weights": weights,
            "recommended_quote_id": None,
            "summary": "Chưa có báo giá nào để phân tích.",
            "rankings": [],
        }

    prices = [q.total_price for q in quotes]
    days = [q.delivery_days for q in quotes]
    min_price, max_price = min(prices), max(prices)
    avg_price = sum(prices) / len(prices)
    min_days, max_days = min(days), max(days)

    rankings: List[Dict[str, Any]] = []

    for q in quotes:
        supplier = q.supplier_company

        # 1. Price score (lower is better)
        if max_price == min_price:
            price_score = 100.0
        else:
            # Blend ratio to min price + range position for realistic differentiation
            ratio_score = (min_price / q.total_price) * 100.0
            price_score = round(min(100.0, max(20.0, ratio_score)), 1)

        # 2. Delivery score (faster is better)
        if max_days == min_days:
            delivery_score = 100.0
        else:
            span = max_days - min_days
            delivery_score = round(100.0 - ((q.delivery_days - min_days) / span) * 55.0, 1)

        # 3. Payment terms score
        payment_score, payment_comment = _score_payment_terms(q.payment_terms)

        # 4. Supplier history & rating score
        hist = get_supplier_history_metrics(db, supplier)
        history_score = hist["history_score"]

        total_score = round(
            price_score * weights["price"]
            + delivery_score * weights["delivery"]
            + payment_score * weights["payment"]
            + history_score * weights["history"],
            1,
        )

        pros: List[str] = []
        cons: List[str] = []
        risks: List[str] = []

        if q.total_price == min_price:
            pros.append(f"Tổng giá thấp nhất trong các báo giá ({q.total_price:,.0f} VNĐ).")
        elif q.total_price <= avg_price:
            pros.append(f"Tổng giá cạnh tranh, thấp hơn mức trung bình ({avg_price:,.0f} VNĐ).")
        else:
            diff_pct = ((q.total_price - min_price) / min_price) * 100.0
            cons.append(f"Tổng giá cao hơn báo giá thấp nhất {diff_pct:.1f}%.")

        if rfq.target_budget and q.total_price > rfq.target_budget:
            over_pct = ((q.total_price - rfq.target_budget) / rfq.target_budget) * 100.0
            risks.append(f"Vượt ngân sách mục tiêu nội bộ {over_pct:.1f}% ({rfq.target_budget:,.0f} VNĐ).")
        elif rfq.target_budget and q.total_price <= rfq.target_budget:
            pros.append("Nằm trong ngân sách mục tiêu nội bộ.")

        if q.delivery_days == min_days:
            pros.append(f"Thời gian giao hàng nhanh nhất ({q.delivery_days} ngày).")
        elif q.delivery_days >= min_days + 5:
            cons.append(f"Thời gian giao hàng dài ({q.delivery_days} ngày, chậm hơn phương án nhanh nhất {q.delivery_days - min_days} ngày).")

        if payment_score >= 85:
            pros.append(payment_comment)
        elif payment_score < 60:
            cons.append(payment_comment)

        if hist["rating"] >= 4.5 and hist["on_time_rate"] >= 90:
            pros.append(f"Lịch sử NCC uy tín cao ({hist['rating']}/5 sao, tỷ lệ giao đúng hạn {hist['on_time_rate']}%).")
        elif hist["rating"] < 4.0 or hist["on_time_rate"] < 85:
            risks.append(f"Lịch sử giao hàng cần lưu ý ({hist['rating']}/5 sao, giao đúng hạn {hist['on_time_rate']}%).")

        if q.total_price < avg_price * 0.80 and len(quotes) >= 2:
            risks.append("Giá chào thấp hơn đáng kể so với mặt bằng chung (>20%), cần kiểm tra kỹ chất lượng/quy cách.")

        if q.quantity < rfq.quantity:
            risks.append(f"Số lượng chào ({q.quantity}) thấp hơn yêu cầu ({rfq.quantity}).")

        rankings.append(
            {
                "quote_id": q.id,
                "quote_code": q.quote_code,
                "supplier_company_id": supplier.id,
                "supplier_name": supplier.name,
                "unit_price": q.unit_price,
                "total_price": q.total_price,
                "delivery_days": q.delivery_days,
                "payment_terms": q.payment_terms,
                "supplier_rating": hist["rating"],
                "supplier_on_time_rate": hist["on_time_rate"],
                "scores": {
                    "price": price_score,
                    "delivery": delivery_score,
                    "payment": payment_score,
                    "history": history_score,
                    "total": total_score,
                },
                "pros": pros,
                "cons": cons,
                "risks": risks,
            }
        )

    rankings.sort(key=lambda r: r["scores"]["total"], reverse=True)
    for idx, item in enumerate(rankings, start=1):
        item["rank"] = idx

    best = rankings[0]
    cheapest = min(rankings, key=lambda r: r["total_price"])
    fastest = min(rankings, key=lambda r: r["delivery_days"])

    summary_parts = [
        f"Theo bộ tiêu chí {prof['label']}, "
        f"hệ thống đề xuất cân nhắc **{best['supplier_name']}** ({best['quote_code']}) với tổng điểm cao nhất **{best['scores']['total']}/100** "
        f"(tổng giá {best['total_price']:,.0f} VNĐ, giao trong {best['delivery_days']} ngày, {best['payment_terms']})."
    ]
    if cheapest["quote_id"] != best["quote_id"]:
        summary_parts.append(
            f"Phương án giá thấp nhất là **{cheapest['supplier_name']}** ({cheapest['total_price']:,.0f} VNĐ), "
            f"tuy nhiên có điểm thấp hơn ở yếu tố giao hàng/thanh toán hoặc lịch sử giao dịch."
        )
    if fastest["quote_id"] != best["quote_id"]:
        summary_parts.append(
            f"Nếu ưu tiên tiến độ gấp, **{fastest['supplier_name']}** có thời gian giao nhanh nhất ({fastest['delivery_days']} ngày)."
        )

    return {
        "is_simulated": True,
        "profile": profile_key,
        "profile_label": prof["label"],
        "simulation_label": "AI Hỗ trợ phân tích (Mô phỏng)",
        "disclaimer": "Lưu ý quản trị: AI chỉ hỗ trợ tổng hợp và đề xuất theo trọng số minh bạch. Quyết định chọn nhà cung cấp và phê duyệt cuối cùng thuộc về người có thẩm quyền của doanh nghiệp Buyer.",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "weights": weights,
        "recommended_quote_id": best["quote_id"],
        "recommended_supplier_name": best["supplier_name"],
        "summary": " ".join(summary_parts),
        "rankings": rankings,
    }
