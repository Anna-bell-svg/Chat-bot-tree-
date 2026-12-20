#!/usr/bin/env python3
"""Mô phỏng dữ liệu theo đúng bảng nhiệm vụ.

Giả định của mô phỏng (KHÔNG phải số liệu thật):
- 6 giống (HC, DP, CV, MT, SN, T1). Mỗi giống có 100 STT: K đánh số 0001–0050, CR đánh số 0051–0100.
- Mỗi giống, K gồm 40 ảnh lá + 10 ảnh ngọn (CH); CR gồm 20 ảnh lá + 20 ảnh chồi (CH) + 10 ảnh toàn cây (TO).
- Số cây mỗi giống, mỗi tình trạng: thay đổi theo kịch bản.
- 55% ảnh chụp thực địa, 45% ảnh internet (link giả để kiểm tra logic).
- Lớp "không phải lá nhãn" không có trong bảng nhiệm vụ, nên được thêm 100 ảnh giả sau lần kiểm tra đầu.
"""
import csv, random, sys, tempfile, io, contextlib
from collections import Counter, defaultdict
from pathlib import Path
sys.path.insert(0, "/home/claude")
import stem_data as sd

GIONG = ["HC", "DP", "CV", "MT", "SN", "T1"]
PLAN = {"K": [("LA", 40), ("CH", 10)], "CR": [("LA", 20), ("CH", 20), ("TO", 10)]}


def build(trees_per_tt, seed=1):
    rng = random.Random(seed)
    root = Path(tempfile.mkdtemp()) / f"cay{trees_per_tt}"
    raw, reject, meta, data = root / "raw_stem", root / "raw_reject", root / "metadata.csv", root / "data"
    raw.mkdir(parents=True)
    reject.mkdir()
    rows = []
    for g in GIONG:
        for tt, stt_range in [("K", range(1, 51)), ("CR", range(51, 101))]:
            items = [bp for bp, n in PLAN[tt] for _ in range(n)]
            rng.shuffle(items)
            for i, (bp, stt) in enumerate(zip(items, stt_range)):
                name = f"{g}_{tt}_{bp}_{stt:04d}.jpg"
                (raw / name).write_bytes(name.encode())
                rows.append({"file": name, "cay_id": f"{g}-{tt}-T{i % trees_per_tt + 1}",
                             "nguon": "", "link_nguon": "", "nguoi_chup": "HS-mo-phong",
                             "ngay": "2026-12-10", "xac_nhan_1": tt, "xac_nhan_2": tt, "ghi_chu": ""})
    thuc = set(rng.sample(range(len(rows)), int(0.55 * len(rows))))
    for i, r in enumerate(rows):
        if i in thuc:
            r["nguon"] = "thuc_dia"
        else:
            r["nguon"] = "internet"
            r["link_nguon"] = f"https://example.org/mo-phong/{r['file']}"
    with open(meta, "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=sd.STEM_COLUMNS)
        w.writeheader()
        w.writerows(rows)

    # Lần 1: chưa có ảnh không phải lá
    e1, _, _ = sd.check_dataset(raw, meta, reject)
    # Thêm 100 ảnh giả cho lớp không phải lá (không có trong bảng nhiệm vụ)
    for i in range(100):
        (reject / f"nen_{i:03d}.jpg").write_bytes(f"nen_{i}".encode())
    errors, warnings, stats = sd.check_dataset(raw, meta, reject)

    with contextlib.redirect_stdout(io.StringIO()):
        sd.build_split(raw, reject, meta, data)
    report = list(csv.DictReader(open(data / "split_report.csv", encoding="utf-8")))
    counts = {}
    for split in sd.SPLITS:
        for cls in sd.ALL_CLASSES:
            counts[(split, cls)] = len(list((data / split / cls).glob("*")))
    trees = defaultdict(set)
    for r in report:
        trees[(r["tap"], r["lop"])].add(r["cay_id"])
    leak = len({c for s in sd.SPLITS for c in []}) 
    tree_split = {}
    leaked = False
    for r in report:
        if tree_split.get(r["cay_id"], r["tap"]) != r["tap"]:
            leaked = True
        tree_split[r["cay_id"]] = r["tap"]
    return {"e1": e1, "errors": errors, "warnings": warnings, "stats": stats,
            "counts": counts, "trees": trees, "leaked": leaked, "report": report}


def show(trees_per_tt):
    r = build(trees_per_tt)
    print(f"\n==================== KỊCH BẢN: {trees_per_tt} cây cho mỗi giống và tình trạng ====================")
    print("Lần 1, chưa có ảnh không phải lá:")
    for e in r["e1"]:
        print("   LỖI:", e)
    print("Lần 2, sau khi thêm ảnh không phải lá:")
    print("   lỗi:", r["errors"] or "không có")
    for w in r["warnings"][:3]:
        print("   cảnh báo:", w)
    if len(r["warnings"]) > 3:
        print(f"   ... và {len(r['warnings']) - 3} cảnh báo khác")
    st = r["stats"]
    print(f"   tổng ảnh hợp lệ: {st['tong_anh']}, ảnh lá K: {st['lop_la']['healthy']}, "
          f"ảnh lá CR: {st['lop_la']['choi_rong']}, tỉ lệ thực địa: {st['ti_le_thuc_dia']:.0%}")
    print(f"   số cây: K-healthy {st['so_cay']['healthy']}, CR {st['so_cay']['choi_rong']}")
    print("   Phân bố ảnh sau khi chia (ảnh lá theo tập):")
    print(f"   {'tập':<6}{'lá khỏe':>10}{'lá chổi rồng':>16}{'không phải lá':>16}{'cây CR':>10}")
    for s in sd.SPLITS:
        print(f"   {s:<6}{r['counts'][(s,'healthy')]:>10}{r['counts'][(s,'choi_rong')]:>16}"
              f"{r['counts'][(s,sd.REJECT_CLASS)]:>16}{len(r['trees'][(s,'choi_rong')]):>10}")
    print("   rò rỉ cây giữa các tập:", "CÓ" if r["leaked"] else "không")


if __name__ == "__main__":
    for t in (2, 5):
        show(t)
