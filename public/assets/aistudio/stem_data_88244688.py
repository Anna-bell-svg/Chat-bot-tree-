#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
stem_data.py - Check and split the STEM dataset according to the task rules.

File naming rule (from the task): Variety_Condition_Part_STT.jpg (Vietnamese: Giống_TìnhTrạng_BộPhận_STT.jpg)
    Variety     : HC, DP, CV, MT, SN, T1
    Condition   : K (healthy), CR (witches' broom, chổi rồng)
    Part        : LA (leaf), CH (shoot/tip), HO (flower cluster), TO (whole tree)
    STT         : 4 digits, e.g. 0001

Structure:
    raw_stem/      group photos, placed directly in the folder, named by the rule above
    raw_reject/    photos that are not longan leaves (hands, soil, background, other leaves)
    metadata.csv   each photo in raw_stem/ has exactly one row (see STEM_COLUMNS)

How to run:
    python stem_data.py check    # check file names, metadata and the share of field photos
    python stem_data.py split    # split by tree -> data/train | val | test

Only leaf photos (LA) go into the model. CH, HO and TO photos are still checked but not used
for training, because their layout differs from leaf photos and can mislead the model.
This module uses only the standard library, so it runs without TensorFlow.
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
NAME_RE = re.compile(r"^([A-Z0-9]+)_([A-Z]+)_([A-Z]+)_(\d{4})\.(jpg|jpeg|png|webp)$")

CLASS_OF = {("K", "LA"): "healthy", ("CR", "LA"): "choi_rong"}
REJECT_CLASS = "khong_phai_la_nhan"
ALL_CLASSES = ["choi_rong", "healthy", REJECT_CLASS]
STEM_COLUMNS = ["file", "cay_id", "nguon", "link_nguon", "nguoi_chup", "ngay",
                "xac_nhan_1", "xac_nhan_2", "ghi_chu"]
NGUON_HOP_LE = {"thuc_dia", "internet"}
# Optional column. If present, only "da_xac_minh" photos go into training.
STATUS_COLUMN = "trang_thai_xac_minh"
STATUS_VALUES = {"da_xac_minh", "cho_xac_minh", "loai_bo"}

def _is_verified(row):
    """A photo is used for training only when its verification status is da_xac_minh.
    Old metadata files without the column are treated as verified."""
    return row.get(STATUS_COLUMN, "da_xac_minh") == "da_xac_minh"
MIN_THUC_DIA_SHARE = 0.5
MIN_LEAF_PER_CLASS = 300
MIN_REJECT = 100
RATIOS = (0.70, 0.15, 0.15)
SEED = 42
SPLITS = ("train", "val", "test")


def parse_name(filename):
    """Return (variety, condition, part, stt) if the name follows the rule, otherwise None."""
    m = NAME_RE.match(filename)
    if not m:
        return None
    giong, tt, bp, stt, _ = m.groups()
    if giong not in GIONG or tt not in TINH_TRANG or bp not in BO_PHAN:
        return None
    return giong, tt, bp, stt


def read_metadata(meta_path=META_PATH):
    """Read metadata.csv. Return (list of rows, list of structural errors)."""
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
    return sum(1 for p in folder.iterdir() if p.is_file() and p.suffix.lower().lstrip(".") in EXT)


def check_dataset(raw_dir=RAW_DIR, meta_path=META_PATH, reject_dir=REJECT_DIR):
    """Check all data. Return (errors, warnings, stats)."""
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

    files = sorted(p.name for p in raw_dir.iterdir() if p.is_file())
    if not files:
        errors.append(f"{raw_dir} chưa có ảnh nào")

    parsed, seen, digests = {}, {}, {}
    for f in files:
        code = parse_name(f)
        if code is None:
            errors.append(f"{f}: sai quy tắc tên, cần dạng Giống_TìnhTrạng_BộPhận_STT.jpg "
                          "(ví dụ HC_K_LA_0001.jpg)")
            continue
        giong, tt, bp, stt_s = code
        stt = int(stt_s)
        # Per the task table: STT runs from 0001 to 0100 for each variety and must not repeat across K and CR.
        if not 1 <= stt <= 100:
            errors.append(f"{f}: STT {stt_s} ngoài khoảng 0001–0100 của nhiệm vụ")
        key = (giong, stt)
        if key in seen:
            errors.append(f"{f}: trùng mã STT {stt_s} của giống {giong} với {seen[key]}")
        seen[key] = f
        # The table pairs K with (1-50) and CR with (51-100). The teacher must confirm this reading.
        if (tt == "K" and stt > 50) or (tt == "CR" and stt <= 50):
            warnings.append(f"{f}: STT {stt_s} không khớp khoảng theo bảng (K: 0001–0050, CR: 0051–0100), cần xác nhận")
        # Duplicate images (common when one photo is downloaded from several pages) inflate evaluation results.
        digest = hashlib.sha256((raw_dir / f).read_bytes()).hexdigest()
        if digest in digests:
            errors.append(f"{f}: trùng nội dung với {digests[digest]} (ảnh trùng làm kết quả đánh giá cao giả)")
        digests[digest] = f
        parsed[f] = code

        r = meta.get(f)
        if r is None:
            errors.append(f"{f}: chưa có dòng trong metadata.csv")
            continue
        if not r.get("cay_id"):
            errors.append(f"{f}: thiếu cay_id")
        if STATUS_COLUMN in r:
            trang_thai = r.get(STATUS_COLUMN, "")
            if trang_thai not in STATUS_VALUES:
                errors.append(f"{f}: {STATUS_COLUMN} phải là da_xac_minh, cho_xac_minh hoặc loai_bo "
                              f"(đang là '{trang_thai or 'trống'}')")
            elif trang_thai != "da_xac_minh":
                warnings.append(f"{f}: đang ở trạng thái {trang_thai}, sẽ không đưa vào huấn luyện")
        nguon = r.get("nguon", "")
        if nguon not in NGUON_HOP_LE:
            errors.append(f"{f}: nguon phải là thuc_dia hoặc internet")
        if nguon == "internet" and not r.get("link_nguon", "").startswith("http"):
            errors.append(f"{f}: ảnh internet cần link_nguon bắt đầu bằng http")
        x1, x2, tt = r.get("xac_nhan_1", ""), r.get("xac_nhan_2", ""), code[1]
        if not x1 or not x2:
            errors.append(f"{f}: thiếu xác nhận của người thứ nhất hoặc thứ hai")
        elif x1 != tt or x2 != tt:
            errors.append(f"{f}: hai xác nhận ({x1}, {x2}) phải cùng bằng mã tình trạng "
                          f"trong tên file ({tt})")

    for name in meta:
        if name not in files:
            errors.append(f"{name}: có trong metadata.csv nhưng không có file trong {raw_dir}")

    if _count_images(reject_dir) == 0:
        errors.append(f"{reject_dir} chưa có ảnh không phải lá nhãn (cần cho lớp {REJECT_CLASS})")
    elif _count_images(reject_dir) < MIN_REJECT:
        warnings.append(f"{REJECT_CLASS}: chỉ có {_count_images(reject_dir)} ảnh, nên có ít nhất {MIN_REJECT}")

    leaf = {cls: 0 for cls in CLASS_OF.values()}
    trees = {cls: set() for cls in CLASS_OF.values()}
    for f, (_, tt, bp, _) in parsed.items():
        if (tt, bp) in CLASS_OF:
            cls = CLASS_OF[(tt, bp)]
            leaf[cls] += 1
            if f in meta and meta[f].get("cay_id"):
                trees[cls].add(meta[f]["cay_id"])
    for cls, n in leaf.items():
        if n < MIN_LEAF_PER_CLASS:
            warnings.append(f"lớp {cls}: {n} ảnh lá, nên có ít nhất {MIN_LEAF_PER_CLASS}")
        if len(trees[cls]) < 3:
            warnings.append(f"lớp {cls}: chỉ có {len(trees[cls])} cây, khó chia đủ train/val/test theo cây")

    share = 0.0
    if parsed:
        thuc_dia = sum(1 for f in parsed if meta.get(f, {}).get("nguon") == "thuc_dia")
        share = thuc_dia / len(parsed)
        if share < MIN_THUC_DIA_SHARE:
            errors.append(f"chỉ {share:.0%} ảnh chụp thực địa, yêu cầu ít nhất 50%")

    stats = {
        "tong_anh": len(parsed),
        "theo_bo_phan": Counter((tt, bp) for (_, tt, bp, _) in parsed.values()),
        "lop_la": leaf,
        "so_cay": {k: len(v) for k, v in trees.items()},
        "ti_le_thuc_dia": share,
    }
    return errors, warnings, stats


def split_by_tree(rows, ratios=RATIOS, seed=SEED):
    """rows: list of (file_name, cay_id). Each tree belongs to exactly one split.

    Each tree goes to the split that is furthest below its target ratio."""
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
    """Randomly split individual images. Used for the non-leaf class, which has no concept of a tree."""
    files = sorted(files)
    random.Random(seed).shuffle(files)
    n = len(files)
    a = int(n * ratios[0])
    b = int(n * ratios[1])
    return {"train": sorted(files[:a]),
            "val": sorted(files[a:a + b]),
            "test": sorted(files[a + b:])}


def build_split(raw_dir=RAW_DIR, reject_dir=REJECT_DIR, meta_path=META_PATH, data_dir=DATA_DIR):
    if (data_dir / "train").exists():
        raise SystemExit(f"{data_dir / 'train'} đã tồn tại. Xóa data/train, val, test trước khi chia lại.")

    errors, _, _ = check_dataset(raw_dir, meta_path, reject_dir)
    if errors:
        raise SystemExit("Dữ liệu chưa đạt. Hãy chạy 'check' và sửa các lỗi sau:\n"
                         + "\n".join(errors[:30]))

    rows, _ = read_metadata(meta_path)
    meta = {r["file"]: r for r in rows}

    leaf_items = {cls: [] for cls in CLASS_OF.values()}
    for f in sorted(p.name for p in raw_dir.iterdir() if p.is_file()):
        _, tt, bp, _ = parse_name(f)
        if (tt, bp) in CLASS_OF and _is_verified(meta[f]):
            leaf_items[CLASS_OF[(tt, bp)]].append((f, meta[f]["cay_id"]))

    plan, src = {}, {}
    for cls, items in leaf_items.items():
        for split, files in split_by_tree(items).items():
            plan[(split, cls)] = files
            src[(split, cls)] = raw_dir

    reject_files = sorted(p.name for p in reject_dir.iterdir()
                          if p.is_file() and p.suffix.lower().lstrip(".") in EXT)
    for split, files in split_random(reject_files).items():
        plan[(split, REJECT_CLASS)] = files
        src[(split, REJECT_CLASS)] = reject_dir

    empty = [(s, c) for s in SPLITS for c in ALL_CLASSES if not plan.get((s, c))]
    if empty:
        raise SystemExit("Một số tập không có ảnh nào: "
                         + ", ".join(f"{c} ở {s}" for s, c in empty)
                         + ". Cần thêm cây hoặc ảnh cho các lớp này.")

    # Re-check: no tree may appear in two splits.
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
            print(f"Tổng số ảnh hợp lệ: {stats['tong_anh']}")
            print(f"Ảnh lá theo lớp: {stats['lop_la']}")
            print(f"Số cây theo lớp: {stats['so_cay']}")
            print(f"Tỉ lệ ảnh thực địa: {stats['ti_le_thuc_dia']:.0%}")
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
