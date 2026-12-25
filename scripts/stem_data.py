#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
stem_data.py (bản đã vá cho Nhãn Xanh v0.3.0 · Thử nghiệm) - Kiểm tra và chia tập dữ liệu STEM.

Quy chuẩn tên tệp: Giống_TìnhTrạng_BộPhận_STT.jpg (không phân biệt hoa/thường phần mở rộng & mã)
    Giống       : HC, DP, CV, MT, SN, T1
    Tình trạng  : K (khỏe mạnh), CR (chổi rồng)
    Bộ phận     : LA (lá), CH (chồi/ngọn), HO (chùm hoa), TO (toàn cây)
    STT         : 4 chữ số, ví dụ 0001

Cách chạy (tương thích hoàn toàn với KIEM_TRA.bat):
    python stem_data.py check    # kiểm tra tên tệp, metadata, trùng ảnh và tỉ lệ thực địa
    python stem_data.py split    # chia tập theo cây (chống rò rỉ dữ liệu) -> data/train | val | test

Các lỗi đã vá so với bản Bo_Thu_Thap_Tam Thoi gốc:
1. Chấp nhận tên tệp viết hoa/thường từ điện thoại (ví dụ HC_K_LA_0001.JPG).
2. Kiểm tra thật quy tắc cay_id không được chứa khoảng trắng.
3. Bỏ qua tệp rác hệ thống (.DS_Store, Thumbs.db, desktop.ini) thay vì báo lỗi sai tên.
4. Thống nhất logic trang_thai_xac_minh giữa check và split: chỉ ảnh da_xac_minh mới
   bắt buộc đủ 2 chữ ký xác nhận và mới tính vào lớp lá / số cây / tỉ lệ thực địa.
"""

import csv
import hashlib
import random
import re
import shutil
import sys
from collections import Counter, defaultdict
from pathlib import Path

RAW_DIR = Path("raw_stem")
REJECT_DIR = Path("raw_reject")
META_PATH = Path("metadata.csv")
DATA_DIR = Path("data")

GIONG = {"HC", "DP", "CV", "MT", "SN", "T1"}
TINH_TRANG = {"K", "CR"}
BO_PHAN = {"LA", "CH", "HO", "TO"}
EXT = {"jpg", "jpeg", "png", "webp"}
IGNORED_FILES = {".ds_store", "thumbs.db", "desktop.ini"}
NAME_RE = re.compile(
    r"^([A-Z0-9]+)_([A-Z]+)_([A-Z]+)_(\d{4})\.(jpg|jpeg|png|webp)$",
    re.IGNORECASE,
)

CLASS_OF = {("K", "LA"): "healthy", ("CR", "LA"): "choi_rong"}
REJECT_CLASS = "khong_phai_la_nhan"
ALL_CLASSES = ["choi_rong", "healthy", REJECT_CLASS]
STEM_COLUMNS = [
    "file",
    "cay_id",
    "nguon",
    "link_nguon",
    "nguoi_chup",
    "ngay",
    "xac_nhan_1",
    "xac_nhan_2",
    "ghi_chu",
]
NGUON_HOP_LE = {"thuc_dia", "internet"}
STATUS_COLUMN = "trang_thai_xac_minh"
STATUS_VALUES = {"da_xac_minh", "cho_xac_minh", "loai_bo"}

MIN_THUC_DIA_SHARE = 0.5
MIN_LEAF_PER_CLASS = 300
MIN_REJECT = 100
RATIOS = (0.70, 0.15, 0.15)
SEED = 42
SPLITS = ("train", "val", "test")


def _is_verified(row):
    """Chỉ dùng ảnh da_xac_minh khi huấn luyện (tệp cũ chưa có cột thì mặc định coi là đã xác minh)."""
    status = row.get(STATUS_COLUMN)
    if status is None or status == "":
        return STATUS_COLUMN not in row
    return status == "da_xac_minh"


def _is_ignored_file(path):
    return path.name.lower() in IGNORED_FILES


def parse_name(filename):
    """Trả về (giong, tt, bp, stt) đã chuẩn hóa chữ hoa nếu hợp lệ, ngược lại None."""
    m = NAME_RE.match(filename)
    if not m:
        return None
    giong, tt, bp, stt, _ = m.groups()
    giong, tt, bp = giong.upper(), tt.upper(), bp.upper()
    if giong not in GIONG or tt not in TINH_TRANG or bp not in BO_PHAN:
        return None
    return giong, tt, bp, stt


def read_metadata(meta_path=META_PATH):
    """Đọc metadata.csv. Trả về (danh sách dòng, danh sách lỗi cấu trúc)."""
    if not meta_path.exists():
        return [], [f"Không tìm thấy {meta_path}"]
    with open(meta_path, encoding="utf-8-sig", newline="") as fh:
        reader = csv.DictReader(fh)
        header = reader.fieldnames or []
        missing = [c for c in STEM_COLUMNS if c not in header]
        if missing:
            return [], [f"{meta_path} thiếu cột: {', '.join(missing)}"]
        rows = [{k: (v or "").strip() for k, v in r.items() if k} for r in reader]
    return rows, []


def _count_images(folder):
    if not folder.exists():
        return 0
    return sum(
        1
        for p in folder.iterdir()
        if p.is_file()
        and not _is_ignored_file(p)
        and p.suffix.lower().lstrip(".") in EXT
    )


def check_dataset(raw_dir=RAW_DIR, meta_path=META_PATH, reject_dir=REJECT_DIR):
    """Kiểm tra toàn bộ dữ liệu. Trả về (errors, warnings, stats)."""
    errors, warnings = [], []
    if not raw_dir.exists():
        return [f"Không tìm thấy thư mục {raw_dir}"], warnings, {}

    rows, struct_errors = read_metadata(meta_path)
    errors += struct_errors

    meta = {}
    for r in rows:
        name = r.get("file", "")
        if not name:
            errors.append("Có dòng metadata không ghi tên file")
        elif name in meta:
            errors.append(f"{name}: xuất hiện nhiều lần trong metadata.csv")
        else:
            meta[name] = r

    all_entries = sorted(p for p in raw_dir.iterdir() if p.is_file())
    files = []
    for p in all_entries:
        if _is_ignored_file(p):
            continue
        if p.suffix.lower().lstrip(".") not in EXT:
            warnings.append(f"{p.name}: bỏ qua vì không phải tệp ảnh hợp lệ")
            continue
        files.append(p.name)

    if not files:
        errors.append(f"{raw_dir} chưa có ảnh nào")

    parsed, verified_files, seen, digests = {}, {}, {}, {}
    status_counts = Counter()
    for f in files:
        code = parse_name(f)
        if code is None:
            errors.append(
                f"{f}: sai quy tắc tên, cần dạng Giống_TìnhTrạng_BộPhận_STT.jpg "
                "(ví dụ HC_K_LA_0001.jpg)"
            )
            continue
        giong, tt, bp, stt_s = code
        stt = int(stt_s)
        if not 1 <= stt <= 100:
            errors.append(f"{f}: STT {stt_s} ngoài khoảng 0001–0100 của nhiệm vụ")
        key = (giong, stt)
        if key in seen:
            errors.append(f"{f}: trùng mã STT {stt_s} của giống {giong} với {seen[key]}")
        seen[key] = f
        if (tt == "K" and stt > 50) or (tt == "CR" and stt <= 50):
            warnings.append(
                f"{f}: STT {stt_s} không khớp khoảng theo bảng (K: 0001–0050, CR: 0051–0100), cần xác nhận"
            )

        digest = hashlib.sha256((raw_dir / f).read_bytes()).hexdigest()
        if digest in digests:
            errors.append(
                f"{f}: trùng nội dung với {digests[digest]} (ảnh trùng làm kết quả đánh giá cao giả)"
            )
        digests[digest] = f
        parsed[f] = code

        r = meta.get(f)
        if r is None:
            errors.append(f"{f}: chưa có dòng trong metadata.csv")
            continue

        cay_id = r.get("cay_id", "")
        if not cay_id:
            errors.append(f"{f}: thiếu cay_id")
        elif any(ch.isspace() for ch in cay_id):
            errors.append(f"{f}: cay_id '{cay_id}' không được chứa khoảng trắng")

        trang_thai = r.get(STATUS_COLUMN, "") if STATUS_COLUMN in r else "da_xac_minh"
        if STATUS_COLUMN in r:
            if trang_thai not in STATUS_VALUES:
                errors.append(
                    f"{f}: {STATUS_COLUMN} phải là da_xac_minh, cho_xac_minh hoặc loai_bo "
                    f"(đang là '{trang_thai or 'trống'}')"
                )
                continue
        status_counts[trang_thai] += 1

        nguon = r.get("nguon", "")
        if nguon not in NGUON_HOP_LE:
            errors.append(f"{f}: nguon phải là thuc_dia hoặc internet")
        if nguon == "internet" and not r.get("link_nguon", "").startswith("http"):
            errors.append(f"{f}: ảnh internet cần link_nguon bắt đầu bằng http")

        if trang_thai != "da_xac_minh":
            warnings.append(f"{f}: đang ở trạng thái {trang_thai}, sẽ không đưa vào huấn luyện")
            continue

        x1 = r.get("xac_nhan_1", "").upper()
        x2 = r.get("xac_nhan_2", "").upper()
        if not x1 or not x2:
            errors.append(f"{f}: thiếu xác nhận của người thứ nhất hoặc thứ hai")
        elif x1 != tt or x2 != tt:
            errors.append(
                f"{f}: hai xác nhận ({x1}, {x2}) phải cùng bằng mã tình trạng "
                f"trong tên file ({tt})"
            )
        else:
            verified_files[f] = code

    file_set = set(files)
    for name in meta:
        if name not in file_set:
            errors.append(f"{name}: có trong metadata.csv nhưng không có file trong {raw_dir}")

    reject_count = _count_images(reject_dir)
    if reject_count == 0:
        errors.append(f"{reject_dir} chưa có ảnh không phải lá nhãn (cần cho lớp {REJECT_CLASS})")
    elif reject_count < MIN_REJECT:
        warnings.append(f"{REJECT_CLASS}: chỉ có {reject_count} ảnh, nên có ít nhất {MIN_REJECT}")

    leaf = {cls: 0 for cls in CLASS_OF.values()}
    trees = {cls: set() for cls in CLASS_OF.values()}
    for f, (_, tt, bp, _) in verified_files.items():
        if (tt, bp) in CLASS_OF:
            cls = CLASS_OF[(tt, bp)]
            leaf[cls] += 1
            trees[cls].add(meta[f]["cay_id"])
    for cls, n in leaf.items():
        if n < MIN_LEAF_PER_CLASS:
            warnings.append(f"lớp {cls}: {n} ảnh lá đã xác minh, nên có ít nhất {MIN_LEAF_PER_CLASS}")
        if len(trees[cls]) < 3:
            warnings.append(
                f"lớp {cls}: chỉ có {len(trees[cls])} cây đã xác minh, khó chia đủ train/val/test theo cây"
            )

    share = 0.0
    if verified_files:
        thuc_dia = sum(1 for f in verified_files if meta.get(f, {}).get("nguon") == "thuc_dia")
        share = thuc_dia / len(verified_files)
        if share < MIN_THUC_DIA_SHARE:
            errors.append(
                f"chỉ {share:.0%} ảnh đã xác minh chụp thực địa, yêu cầu ít nhất 50%"
            )

    stats = {
        "tong_anh": len(parsed),
        "anh_da_xac_minh": len(verified_files),
        "theo_trang_thai": dict(status_counts),
        "theo_bo_phan": Counter((tt, bp) for (_, tt, bp, _) in verified_files.values()),
        "lop_la": leaf,
        "so_cay": {k: len(v) for k, v in trees.items()},
        "ti_le_thuc_dia": share,
        "so_anh_loai_bo": reject_count,
    }
    return errors, warnings, stats


def split_by_tree(rows, ratios=RATIOS, seed=SEED):
    """Mỗi cây chỉ nằm trong đúng một tập train/val/test để tránh rò rỉ dữ liệu."""
    trees = defaultdict(list)
    for fname, cay in rows:
        trees[cay].append(fname)
    keys = sorted(trees)
    random.Random(seed).shuffle(keys)

    total = len(rows)
    targets = {s: r * total for s, r in zip(SPLITS, ratios)}
    out = {s: [] for s in SPLITS}
    for k in keys:
        deficit = {s: targets[s] - len(out[s]) for s in SPLITS}
        best = max(SPLITS, key=lambda s: (deficit[s], -SPLITS.index(s)))
        out[best].extend(trees[k])
    return {s: sorted(v) for s, v in out.items()}


def split_random(files, ratios=RATIOS, seed=SEED):
    """Chia ngẫu nhiên ảnh lớp không phải lá nhãn (không có mã cây)."""
    files = sorted(files)
    random.Random(seed).shuffle(files)
    n = len(files)
    a = int(n * ratios[0])
    b = int(n * ratios[1])
    return {
        "train": sorted(files[:a]),
        "val": sorted(files[a : a + b]),
        "test": sorted(files[a + b :]),
    }


def build_split(raw_dir=RAW_DIR, reject_dir=REJECT_DIR, meta_path=META_PATH, data_dir=DATA_DIR):
    if (data_dir / "train").exists():
        raise SystemExit(
            f"{data_dir / 'train'} đã tồn tại. Xóa data/train, val, test trước khi chia lại."
        )

    errors, _, _ = check_dataset(raw_dir, meta_path, reject_dir)
    if errors:
        raise SystemExit(
            "Dữ liệu chưa đạt. Hãy chạy 'check' và sửa các lỗi sau:\n"
            + "\n".join(errors[:30])
        )

    rows, _ = read_metadata(meta_path)
    meta = {r["file"]: r for r in rows}

    leaf_items = {cls: [] for cls in CLASS_OF.values()}
    for p in sorted(raw_dir.iterdir()):
        if not p.is_file() or _is_ignored_file(p) or p.suffix.lower().lstrip(".") not in EXT:
            continue
        code = parse_name(p.name)
        if not code:
            continue
        _, tt, bp, _ = code
        if (tt, bp) in CLASS_OF and _is_verified(meta[p.name]):
            leaf_items[CLASS_OF[(tt, bp)]].append((p.name, meta[p.name]["cay_id"]))

    plan, src = {}, {}
    for cls, items in leaf_items.items():
        for split, files in split_by_tree(items).items():
            plan[(split, cls)] = files
            src[(split, cls)] = raw_dir

    reject_files = sorted(
        p.name
        for p in reject_dir.iterdir()
        if p.is_file() and not _is_ignored_file(p) and p.suffix.lower().lstrip(".") in EXT
    )
    for split, files in split_random(reject_files).items():
        plan[(split, REJECT_CLASS)] = files
        src[(split, REJECT_CLASS)] = reject_dir

    empty = [(s, c) for s in SPLITS for c in ALL_CLASSES if not plan.get((s, c))]
    if empty:
        raise SystemExit(
            "Một số tập không có ảnh nào: "
            + ", ".join(f"{c} ở {s}" for s, c in empty)
            + ". Cần thêm cây hoặc ảnh cho các lớp này."
        )

    tree_split, report = {}, []
    for (split, cls), files in sorted(plan.items()):
        out = data_dir / split / cls
        out.mkdir(parents=True, exist_ok=True)
        for f in files:
            shutil.copy2(src[(split, cls)] / f, out / f)
            if cls != REJECT_CLASS:
                cay = meta[f]["cay_id"]
                if tree_split.get(cay, split) != split:
                    raise SystemExit(f"Lỗi nội bộ: cây {cay} nằm ở hai tập")
                tree_split[cay] = split
                report.append([f, cls, split, cay])

    data_dir.mkdir(parents=True, exist_ok=True)
    with open(data_dir / "split_report.csv", "w", encoding="utf-8", newline="") as fh:
        writer = csv.writer(fh)
        writer.writerow(["file", "lop", "tap", "cay_id"])
        writer.writerows(report)

    print(f"{'Tập':<7}" + "".join(f"{c:>20}" for c in ALL_CLASSES))
    for split in SPLITS:
        print(f"{split:<7}" + "".join(f"{len(plan.get((split, c), [])):>20}" for c in ALL_CLASSES))
    print(f"\nĐã chia dữ liệu vào {data_dir}. Chi tiết từng ảnh: {data_dir / 'split_report.csv'}")


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else "check"
    if cmd == "check":
        errors, warnings, stats = check_dataset()
        if stats:
            print(f"Tổng số ảnh hợp lệ: {stats['tong_anh']} (đã xác minh: {stats['anh_da_xac_minh']})")
            print(f"Phân loại trạng thái: {stats['theo_trang_thai']}")
            print(f"Ảnh lá đã xác minh theo lớp: {stats['lop_la']}")
            print(f"Số cây đã xác minh theo lớp: {stats['so_cay']}")
            print(f"Tỉ lệ ảnh thực địa (đã xác minh): {stats['ti_le_thuc_dia']:.0%}")
            print(f"Ảnh không phải lá nhãn (raw_reject): {stats['so_anh_loai_bo']}")
        for w in warnings:
            print("Cảnh báo:", w)
        for e in errors:
            print("LỖI:", e)
        print("KẾT QUẢ:", "ĐẠT" if not errors else f"CHƯA ĐẠT ({len(errors)} lỗi)")
        sys.exit(1 if errors else 0)
    elif cmd == "split":
        build_split()
    else:
        print("Cách dùng: python stem_data.py [check|split]")
        sys.exit(2)


if __name__ == "__main__":
    main()
