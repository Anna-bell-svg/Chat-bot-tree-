#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
longan_ai.py - File duy nhất cho toàn bộ quy trình phân loại bệnh lá nhãn (MobileNetV2),
có chế độ trò chuyện tiếng Việt.

Các lệnh:
    python longan_ai.py                    # Open the chat mode (default)
    python longan_ai.py chat               # Same as above
    python longan_ai.py split              # Split data/raw -> data/train | val | test (run once only)
    python longan_ai.py train              # Train; save the best checkpoint by validation macro-F1
    python longan_ai.py test               # Evaluate on data/test
    python longan_ai.py export             # Export ONNX and longan_multi.json for the web
    python longan_ai.py predict anh.jpg    # Predict one photo
    python longan_ai.py anh.jpg            # Shorthand for predict
    python longan_ai.py tfjs-train         # Train with Keras (for TensorFlow.js)
    python longan_ai.py tfjs-test          # Evaluate the Keras model on data/test
    python longan_ai.py tfjs-export        # Convert to TensorFlow.js into docs/
    python longan_ai.py all                # train + test + export

Trò chuyện tự do bằng Claude (tùy chọn): đặt biến môi trường ANTHROPIC_API_KEY và cài
thư viện anthropic. Khi đó chỉ văn bản được gửi đi, ảnh không bao giờ được gửi.
Nếu không đặt khóa, chat chỉ trả lời theo mẫu có sẵn, không cần mạng.
"""

import argparse
import csv
import json
import os
import random
import re
import shutil
import subprocess
import sys
import unicodedata
from collections import Counter
from pathlib import Path

import numpy as np
import torch
from PIL import Image, ImageOps
from sklearn.metrics import classification_report, confusion_matrix, f1_score
from torch import nn
from torch.utils.data import DataLoader, WeightedRandomSampler
from torchvision import datasets, models, transforms


# =====================================================================
# 1. CONFIGURATION
# =====================================================================
RAW_DIR = Path("data/raw")          # original photos, one folder per class
DATA_DIR = Path("data")             # holds train / val / test
CKPT = Path("longan_multi.pt")
ONNX_PATH = Path("longan_multi.onnx")
LABELS_PATH = Path("longan_multi.json")
REJECT_CLASS = "khong_phai_la_nhan"

IMG_SIZE = 224
BATCH_SIZE = 32
EPOCHS = 30
PATIENCE = 6                        # stop if val macro-F1 does not improve for 6 epochs
LR_BACKBONE = 1e-4
LR_HEAD = 1e-3
WEIGHT_DECAY = 1e-4
LABEL_SMOOTHING = 0.05
SPLIT = (0.70, 0.15, 0.15)          # train / val / test
SEED = 42
MIN_TRAIN_WARN = 200                # warn if a class has fewer photos than this
CONF_THRESHOLD = 0.70

# Classes, as defined by the contest task: healthy leaf, witches'-broom leaf, and non-leaf photo.
# The order must be alphabetical to match ImageFolder.
ACTIVE_CLASSES = ["choi_rong", "healthy", REJECT_CLASS]
CALIB_TARGET_ACC = 0.95      # minimum accuracy on the photos that receive an answer
CALIB_MIN_COVERAGE = 0.50    # minimum share of photos that must receive an answer
TEST_ERRORS_PATH = Path("longan_tf_test_errors.csv")

MEAN = [0.485, 0.456, 0.406]
STD = [0.229, 0.224, 0.225]
IMG_EXT = {".jpg", ".jpeg", ".png", ".webp"}

LLM_MODEL = "claude-haiku-5-5"
LLM_SYSTEM = (
    "Bạn là trợ lý hỗ trợ người trồng nhãn ở Việt Nam. Trả lời bằng tiếng Việt, "
    "ngắn gọn, dễ hiểu. Bạn chỉ nhận được văn bản, không nhận ảnh. Kết quả phân loại "
    "của mô hình chỉ là sàng lọc, không phải chẩn đoán chính thức. Không khẳng định "
    "chắc chắn một bệnh; khi cần xử lý, khuyến nghị người dùng liên hệ cán bộ khuyến nông "
    "hoặc kỹ sư nông nghiệp. Bạn có thể trò chuyện bình thường, nhưng ưu tiên các câu "
    "hỏi về cây nhãn."
)

# Keys must match the class folder names. The advice text must be reviewed by extension officers.
DISEASE_INFO = {
    "healthy": {
        "name": "Lá khỏe mạnh",
        "advice": "Lá đang khỏe. Tiếp tục theo dõi định kỳ, chăm sóc và bón phân cân đối.",
    },
    "suong_mai": {
        "name": "Nghi bệnh sương mai",
        "advice": "Hạn chế tưới đẫm lá vào buổi tối, cắt tỉa tán cho thông thoáng. "
                  "Nên liên hệ cán bộ khuyến nông để được hướng dẫn xử lý phù hợp.",
    },
    "than_thu": {
        "name": "Nghi bệnh thán thư",
        "advice": "Vệ sinh vườn, thu gom lá và cành bệnh. "
                  "Nên liên hệ cán bộ khuyến nông để được hướng dẫn xử lý phù hợp.",
    },
    "dom_la": {
        "name": "Nghi bệnh đốm lá",
        "advice": "Theo dõi mức độ lan rộng, tránh làm ướt lá kéo dài. "
                  "Nên liên hệ cán bộ khuyến nông để được hướng dẫn xử lý phù hợp.",
    },
    "thieu_nito": {
        "name": "Nghi thiếu nitơ",
        "advice": "Kiểm tra chế độ bón phân đạm. "
                  "Nên xác nhận bằng phân tích đất hoặc lá trước khi bón bổ sung.",
    },
    "thieu_bo": {
        "name": "Nghi thiếu bo",
        "advice": "Kiểm tra chế độ bón phân vi lượng. "
                  "Nên xác nhận bằng phân tích đất hoặc lá trước khi bón bổ sung.",
    },
    "thieu_kali": {
        "name": "Nghi thiếu kali",
        "advice": "Kiểm tra chế độ bón phân kali. "
                  "Nên xác nhận bằng phân tích đất hoặc lá trước khi bón bổ sung.",
    },
    "choi_rong": {
        "name": "Nghi bệnh chổi rồng",
        "advice": "Đây là dấu hiệu nghi bệnh chổi rồng. Hãy báo cho giáo viên hoặc cán bộ "
                  "khuyến nông để xác nhận trước khi xử lý. Không tự ý phun thuốc khi chưa có hướng dẫn.",
    },
    REJECT_CLASS: {
        "name": "Không phải lá nhãn",
        "advice": "Ảnh không phải lá nhãn.",
    },
}


# =====================================================================
# 2. IMAGE PREPROCESSING
# =====================================================================
train_tf = transforms.Compose([
    transforms.RandomResizedCrop(IMG_SIZE, scale=(0.6, 1.0)),
    transforms.RandomHorizontalFlip(),
    transforms.RandomVerticalFlip(),
    # No hue shift: it would distort yellow/brown colours, which are signs of disease.
    transforms.ColorJitter(brightness=0.25, contrast=0.25, saturation=0.2),
    transforms.ToTensor(),
    transforms.Normalize(MEAN, STD),
])


def make_eval_tf(img_size, mean, std):
    """Resize directly to the model size so the whole leaf is kept (no CenterCrop)."""
    return transforms.Compose([
        transforms.Resize((img_size, img_size)),
        transforms.ToTensor(),
        transforms.Normalize(mean, std),
    ])


eval_tf = make_eval_tf(IMG_SIZE, MEAN, STD)


def load_rgb(path):
    """Read a photo, apply the EXIF rotation (phone photos), and convert to RGB."""
    with Image.open(path) as img:
        return ImageOps.exif_transpose(img).convert("RGB")


# =====================================================================
# 3. MODEL UTILITIES
# =====================================================================
def set_seed(seed):
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)


def get_device():
    return torch.device("cuda" if torch.cuda.is_available() else "cpu")


def build_model(num_classes, pretrained=True):
    weights = models.MobileNet_V2_Weights.DEFAULT if pretrained else None
    model = models.mobilenet_v2(weights=weights)
    # The classifier.1.* key names are kept, so the checkpoint still matches the structure.
    model.classifier = nn.Sequential(
        nn.Dropout(0.2),
        nn.Linear(model.last_channel, num_classes),
    )
    return model


def load_ckpt_model(device):
    """Load a checkpoint and return (model, classes, img_size, mean, std)."""
    if not CKPT.exists():
        raise SystemExit(f"Không tìm thấy checkpoint '{CKPT}'. Hãy chạy 'train' trước.")
    ckpt = torch.load(CKPT, map_location=device, weights_only=True)
    classes = ckpt["classes"]
    model = build_model(len(classes), pretrained=False).to(device)
    model.load_state_dict(ckpt["state_dict"])
    model.eval()
    return (model, classes,
            ckpt.get("img_size", IMG_SIZE),
            ckpt.get("mean", MEAN),
            ckpt.get("std", STD))


def decide_status(label, conf, threshold=CONF_THRESHOLD):
    """Decide the status and message from the predicted label and the confidence."""
    if label == REJECT_CLASS:
        return "not_leaf", "Ảnh không phải lá nhãn. Vui lòng chụp lại gần một chiếc lá."
    if conf < threshold:
        return "uncertain", (
            f"Độ tin cậy {conf:.0%} thấp hơn ngưỡng {threshold:.0%}. "
            "Vui lòng chụp lại rõ hơn, đủ sáng và lấy nét vào lá."
        )
    default = "Chưa có khuyến nghị cho nhãn này."
    return "ok", DISEASE_INFO.get(label, {}).get("advice", default)


# =====================================================================
# 4. SPLITTING THE DATA  (command: split)
# =====================================================================
def split_dataset():
    if (DATA_DIR / "train").exists():
        raise SystemExit("data/train đã tồn tại. Xóa data/train, val, test trước khi chia lại.")
    if not RAW_DIR.exists():
        raise SystemExit(f"Không tìm thấy {RAW_DIR}. Hãy đặt ảnh vào đó, mỗi lớp một thư mục.")

    random.seed(SEED)
    for cls_dir in sorted(p for p in RAW_DIR.iterdir() if p.is_dir()):
        files = sorted(f for f in cls_dir.iterdir() if f.suffix.lower() in IMG_EXT)
        random.shuffle(files)

        n = len(files)
        n_train = int(n * SPLIT[0])
        n_val = int(n * SPLIT[1])
        parts = {
            "train": files[:n_train],
            "val": files[n_train:n_train + n_val],
            "test": files[n_train + n_val:],
        }
        for split, items in parts.items():
            out = DATA_DIR / split / cls_dir.name
            out.mkdir(parents=True, exist_ok=True)
            for f in items:
                shutil.copy2(f, out / f.name)

        print(f"{cls_dir.name:22s} tổng={n:4d} | train={len(parts['train'])} "
              f"val={len(parts['val'])} test={len(parts['test'])}")


# =====================================================================
# 5. TRAINING  (command: train)
# =====================================================================
def check_datasets(train_ds, val_ds):
    if len(train_ds.classes) < 2:
        raise SystemExit("Cần ít nhất 2 lớp để huấn luyện.")
    if train_ds.classes != val_ds.classes:
        raise SystemExit(
            f"Tên lớp train và val không khớp: {train_ds.classes} vs {val_ds.classes}"
        )
    if REJECT_CLASS not in train_ds.classes:
        print(f"Cảnh báo: thiếu lớp '{REJECT_CLASS}'. Mô hình có thể gán nhãn bệnh "
              "cho ảnh không phải lá nhãn.")

    tc, vc = Counter(train_ds.targets), Counter(val_ds.targets)
    print("Số ảnh train theo lớp:", {c: tc[i] for i, c in enumerate(train_ds.classes)})
    print("Số ảnh val theo lớp:  ", {c: vc[i] for i, c in enumerate(train_ds.classes)})
    for i, name in enumerate(train_ds.classes):
        if tc[i] == 0 or vc[i] == 0:
            raise SystemExit(f"Thiếu ảnh cho lớp '{name}' ở train hoặc val.")
        if tc[i] < MIN_TRAIN_WARN:
            print(f"Cảnh báo: lớp '{name}' chỉ có {tc[i]} ảnh train, nên bổ sung thêm.")


def run_epoch(model, loader, criterion, device, num_classes, optimizer=None):
    training = optimizer is not None
    model.train(training)
    total_loss, preds, labels = 0.0, [], []

    with torch.set_grad_enabled(training):
        for x, y in loader:
            x = x.to(device, non_blocking=True)
            y = y.to(device, non_blocking=True)
            logits = model(x)
            loss = criterion(logits, y)
            if training:
                optimizer.zero_grad(set_to_none=True)
                loss.backward()
                optimizer.step()
            total_loss += loss.item() * y.size(0)
            preds += logits.argmax(1).cpu().tolist()
            labels += y.cpu().tolist()

    n = len(labels)
    if n == 0:
        return 0.0, 0.0, 0.0
    acc = sum(p == t for p, t in zip(preds, labels)) / n
    macro_f1 = f1_score(labels, preds, labels=list(range(num_classes)),
                        average="macro", zero_division=0)
    return total_loss / n, macro_f1, acc


def train():
    set_seed(SEED)
    device = get_device()
    pin_memory = device.type == "cuda"

    if not (DATA_DIR / "train").exists() or not (DATA_DIR / "val").exists():
        raise SystemExit(
            "Chưa có data/train hoặc data/val. Hãy chạy 'python longan_ai.py split' trước."
        )

    train_ds = datasets.ImageFolder(DATA_DIR / "train", transform=train_tf, loader=load_rgb)
    val_ds = datasets.ImageFolder(DATA_DIR / "val", transform=eval_tf, loader=load_rgb)
    check_datasets(train_ds, val_ds)
    classes = train_ds.classes
    num_classes = len(classes)
    print("Các lớp:", classes)

    # Class balancing: rarer classes are sampled more often.
    counts = Counter(train_ds.targets)
    weights = [1.0 / counts[t] for t in train_ds.targets]
    sampler = WeightedRandomSampler(weights, num_samples=len(weights), replacement=True)

    train_dl = DataLoader(train_ds, batch_size=BATCH_SIZE, sampler=sampler,
                          num_workers=0, pin_memory=pin_memory)
    val_dl = DataLoader(val_ds, batch_size=BATCH_SIZE, shuffle=False,
                        num_workers=0, pin_memory=pin_memory)

    model = build_model(num_classes, pretrained=True).to(device)
    optimizer = torch.optim.AdamW([
        {"params": model.features.parameters(), "lr": LR_BACKBONE},
        {"params": model.classifier.parameters(), "lr": LR_HEAD},
    ], weight_decay=WEIGHT_DECAY)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=EPOCHS)
    criterion = nn.CrossEntropyLoss(label_smoothing=LABEL_SMOOTHING)

    best_f1, bad_epochs = -1.0, 0
    for epoch in range(1, EPOCHS + 1):
        tr_loss, _, tr_acc = run_epoch(model, train_dl, criterion, device, num_classes, optimizer)
        va_loss, va_f1, va_acc = run_epoch(model, val_dl, criterion, device, num_classes)
        scheduler.step()

        print(
            f"Epoch {epoch:02d}/{EPOCHS} | "
            f"train_loss={tr_loss:.4f} train_acc={tr_acc:.2%} | "
            f"val_loss={va_loss:.4f} val_acc={va_acc:.2%} val_macroF1={va_f1:.4f}"
        )

        if va_f1 > best_f1:
            best_f1, bad_epochs = va_f1, 0
            torch.save({
                "state_dict": model.state_dict(),
                "classes": classes,
                "img_size": IMG_SIZE,
                "mean": MEAN,
                "std": STD,
            }, CKPT)
        else:
            bad_epochs += 1
            if bad_epochs >= PATIENCE:
                print("Dừng sớm: val macro-F1 không cải thiện.")
                break

    print(f"\nVal macro-F1 tốt nhất: {best_f1:.4f}. Đã lưu {CKPT}")


# =====================================================================
# 6. TESTING  (command: test)
# =====================================================================
def test():
    test_dir = DATA_DIR / "test"
    if not test_dir.exists():
        raise SystemExit(f"Không tìm thấy '{test_dir}'. Hãy chạy 'split' trước.")

    device = get_device()
    model, classes, img_size, mean, std = load_ckpt_model(device)

    test_ds = datasets.ImageFolder(test_dir, transform=make_eval_tf(img_size, mean, std),
                                   loader=load_rgb)
    if len(test_ds) == 0:
        raise SystemExit("data/test chưa có ảnh.")
    if test_ds.classes != classes:
        raise SystemExit(
            f"Lớp trong data/test {test_ds.classes} không khớp checkpoint {classes}"
        )

    tc = Counter(test_ds.targets)
    print("Số ảnh test theo lớp:", {c: tc[i] for i, c in enumerate(classes)})

    test_dl = DataLoader(test_ds, batch_size=BATCH_SIZE, shuffle=False,
                         num_workers=0, pin_memory=(device.type == "cuda"))
    preds, labels = [], []
    with torch.no_grad():
        for x, y in test_dl:
            logits = model(x.to(device, non_blocking=True))
            preds += logits.argmax(1).cpu().tolist()
            labels += y.tolist()

    label_ids = list(range(len(classes)))
    acc = sum(p == t for p, t in zip(preds, labels)) / len(labels)
    macro_f1 = f1_score(labels, preds, labels=label_ids, average="macro", zero_division=0)

    print(f"\n=== KẾT QUẢ KIỂM THỬ ({len(labels)} ảnh) ===")
    print(f"Test accuracy: {acc:.2%} | Test macro-F1: {macro_f1:.4f}\n")
    print(classification_report(labels, preds, labels=label_ids, target_names=classes,
                                digits=4, zero_division=0))
    print("Ma trận nhầm lẫn (hàng = nhãn thật, cột = dự đoán)")
    print("Thứ tự lớp:", classes)
    print(confusion_matrix(labels, preds, labels=label_ids))


# =====================================================================
# 7. EXPORT ONNX FOR THE WEB  (command: export)
# =====================================================================
def export_onnx():
    cpu = torch.device("cpu")
    model, classes, img_size, mean, std = load_ckpt_model(cpu)
    dummy = torch.randn(1, 3, img_size, img_size)
    torch.onnx.export(
        model, dummy, str(ONNX_PATH),
        input_names=["image"], output_names=["logits"],
        dynamic_axes={"image": {0: "batch"}, "logits": {0: "batch"}},
        opset_version=17,
    )

    missing = [c for c in classes if c not in DISEASE_INFO]
    if missing:
        print(f"Cảnh báo: thiếu khuyến nghị cho các lớp {missing}. Hãy bổ sung vào DISEASE_INFO.")

    # This file tells the web page the label order, how to normalise photos, and the advice text.
    LABELS_PATH.write_text(json.dumps({
        "classes": classes,
        "img_size": img_size,
        "mean": mean,
        "std": std,
        "disease_info": DISEASE_INFO,
    }, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"Đã xuất ONNX: {ONNX_PATH}")
    print(f"Đã xuất nhãn và khuyến nghị: {LABELS_PATH}")


# =====================================================================
# 8. CLASSIFY ONE PHOTO  (command: predict, also used by chat)
# =====================================================================
_model_cache = {}


def classify(image_path, threshold=CONF_THRESHOLD):
    """Classify one photo and return a dict. This function prints nothing."""
    img_path = Path(image_path)
    if not img_path.exists():
        raise FileNotFoundError(f"Không tìm thấy ảnh: {img_path}")

    device = get_device()
    if "bundle" not in _model_cache:
        _model_cache["bundle"] = load_ckpt_model(device)
    model, classes, img_size, mean, std = _model_cache["bundle"]

    tensor = make_eval_tf(img_size, mean, std)(load_rgb(img_path)).unsqueeze(0).to(device)
    with torch.no_grad():
        probs = torch.softmax(model(tensor), dim=1)[0].cpu()

    top = torch.topk(probs, k=min(3, len(classes)))
    ranked = [(classes[i], round(p, 4))
              for p, i in zip(top.values.tolist(), top.indices.tolist())]
    label, conf = ranked[0]
    status, message = decide_status(label, conf, threshold)

    return {
        "path": str(img_path),
        "status": status,
        "label": label,
        "name": DISEASE_INFO.get(label, {}).get("name", label),
        "confidence": conf,
        "top3": ranked,
        "message": message,
    }


def format_prediction(res):
    lines = [f"Ảnh: {res['path']}", "Các khả năng cao nhất:"]
    for cls_name, p in res["top3"]:
        lines.append(f"  - {cls_name}: {p:.2%}")
    lines.append(f"=> Trạng thái: {res['status']}")
    lines.append(f"=> Kết quả: {res['name']} (độ tin cậy {res['confidence']:.2%})")
    lines.append(f"=> Khuyến nghị: {res['message']}")
    return "\n".join(lines)


def predict(image_path):
    try:
        res = classify(image_path)
    except FileNotFoundError as e:
        raise SystemExit(str(e))
    print(format_prediction(res))
    return res


# =====================================================================
# 9. CHAT  (command: chat, or run with no arguments)
# =====================================================================
IMG_PATH_RE = re.compile(
    r'"([^"]+\.(?:jpe?g|png|webp))"|(\S+\.(?:jpe?g|png|webp))', re.IGNORECASE
)
EXIT_WORDS = ["thoat", "exit", "quit", "tam biet", "bye"]
GREET_WORDS = ["xin chao", "chao", "hello", "hi"]
HELP_WORDS = ["giup", "help", "huong dan", "lam duoc gi", "ban la ai"]
LIST_WORDS = ["co benh gi", "nhung benh nao", "cac benh", "danh sach benh", "benh nao"]
PHOTO_WORDS = ["chup", "anh mo", "khong ro", "chup lai"]
ADVICE_WORDS = ["xu ly", "cach tri", "lam sao", "nen lam", "phai lam", "thuoc"]
DISEASE_ALIASES = {
    "healthy": ["la khoe", "khong benh", "khoe manh"],
    "suong_mai": ["suong mai"],
    "than_thu": ["than thu"],
    "dom_la": ["dom la"],
    "thieu_nito": ["thieu nito", "nito"],
    "thieu_bo": ["thieu bo"],
    "thieu_kali": ["thieu kali", "kali"],
    REJECT_CLASS: ["khong phai la nhan", "khong phai la"],
}

GREETING = ("Chào bạn! Bạn có thể gửi đường dẫn ảnh lá nhãn để mình phân loại, "
            "hoặc hỏi về một bệnh cụ thể. Gõ 'giúp' để xem thêm.")
HELP_TEXT = (
    "Mình có thể giúp bạn:\n"
    "- Phân loại ảnh: gửi đường dẫn ảnh, ví dụ D:\\anh\\la.jpg. Có thể kèm chữ, "
    "ví dụ: xem giúp D:\\anh\\la.jpg\n"
    "- Hỏi về bệnh: ví dụ 'sương mai là gì' hoặc 'thiếu kali'\n"
    "- Hỏi cách xử lý sau khi phân loại: 'cách xử lý thế nào?'\n"
    "- Xem danh sách nhãn: 'có những bệnh nào?'\n"
    "- Gõ 'thoát' để kết thúc.\n"
    "Kết quả chỉ mang tính sàng lọc, cần cán bộ khuyến nông xác nhận trước khi xử lý."
)
PHOTO_TIPS = (
    "Để ảnh rõ hơn, bạn nên chụp gần một chiếc lá, đủ sáng (tránh ngược sáng), "
    "lấy nét vào lá, và chụp cả mặt trên lẫn mặt dưới nếu có triệu chứng."
)
OFFLINE_FALLBACK = (
    "Mình chưa hiểu câu này. Bạn có thể gửi đường dẫn ảnh lá nhãn, hỏi về một bệnh "
    "cụ thể (ví dụ 'sương mai'), hoặc gõ 'giúp'. Muốn trò chuyện tự do, hãy đặt biến "
    "môi trường ANTHROPIC_API_KEY rồi chạy lại."
)


def norm(text):
    """Remove diacritics, map đ to d, and lowercase. Used to match Vietnamese keywords."""
    text = text.replace("đ", "d").replace("Đ", "D")
    text = unicodedata.normalize("NFD", text)
    text = "".join(ch for ch in text if unicodedata.category(ch) != "Mn")
    return re.sub(r"\s+", " ", text.lower()).strip()


def has_any(t, words):
    return any(re.search(r"\b" + re.escape(w) + r"\b", t) for w in words)


def find_image_path(text):
    mt = IMG_PATH_RE.search(text)
    return (mt.group(1) or mt.group(2)) if mt else None


def match_disease(t):
    for key, aliases in DISEASE_ALIASES.items():
        if has_any(t, aliases):
            return key
    return None


def llm_enabled():
    return bool(os.environ.get("ANTHROPIC_API_KEY"))


def ask_llm(question, state):
    import anthropic  # requires: python -m pip install anthropic

    client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
    system = LLM_SYSTEM
    last = state["last"]
    if last:
        # Send only the text result of the classification, not the file path or the photo.
        system += (f"\n\nKết quả phân loại gần nhất (ảnh không được gửi đi): "
                   f"nhãn={last['label']}, tên={last['name']}, "
                   f"độ tin cậy={last['confidence']:.0%}, trạng thái={last['status']}.")

    history = state["history"][-10:]
    while history and history[0]["role"] != "user":
        history = history[1:]
    messages = history + [{"role": "user", "content": question}]

    resp = client.messages.create(model=LLM_MODEL, max_tokens=700,
                                  system=system, messages=messages)
    return "".join(b.text for b in resp.content
                   if getattr(b, "type", "") == "text").strip()


def free_answer(text, state):
    if not llm_enabled():
        return OFFLINE_FALLBACK
    try:
        reply = ask_llm(text, state)
    except ImportError:
        return "Chưa cài thư viện anthropic. Chạy: python -m pip install anthropic"
    except Exception as e:  # network error, wrong key, quota exceeded...
        return f"Không gọi được Claude ({type(e).__name__}). Bạn thử lại sau nhé."

    state["history"] += [{"role": "user", "content": text},
                         {"role": "assistant", "content": reply}]
    return reply or "Mình chưa có câu trả lời phù hợp. Bạn thử hỏi cách khác nhé."


def handle_image(path, state):
    try:
        res = classify(path)
    except FileNotFoundError:
        return f"Mình không tìm thấy ảnh tại: {path}. Bạn kiểm tra lại đường dẫn nhé."
    except SystemExit as e:  # for example: no checkpoint yet
        return str(e)
    state["last"] = res
    return (format_prediction(res)
            + "\n\nBạn muốn biết cách xử lý không? Gõ 'cách xử lý thế nào?'")


def advice_for_last(res):
    if res["status"] == "ok":
        return (f"{res['name']}: {res['message']}\n\n"
                "Đây là kết quả sàng lọc. Hãy nhờ cán bộ khuyến nông xác nhận trước khi xử lý.")
    if res["status"] == "uncertain":
        return "Ảnh gần nhất chưa đủ rõ để kết luận.\n" + PHOTO_TIPS
    return res["message"]


def describe_disease(key):
    info = DISEASE_INFO[key]
    return f"{info['name']}: {info['advice']}"


def list_diseases():
    lines = ["Các nhãn mà mô hình nhận biết:"]
    for key in ACTIVE_CLASSES:
        if key != REJECT_CLASS:
            lines.append(f"- {DISEASE_INFO[key]['name']}")
    return "\n".join(lines)


def respond(text, state):
    """Return (reply, whether the conversation ends). Prints nothing, easy to test."""
    t = norm(text)
    if has_any(t, EXIT_WORDS):
        return "Tạm biệt! Chúc bạn chăm sóc vườn nhãn tốt.", True

    img = find_image_path(text)
    if img:
        return handle_image(img, state), False
    if has_any(t, GREET_WORDS) and len(t.split()) <= 4:
        return GREETING, False
    if has_any(t, HELP_WORDS):
        return HELP_TEXT, False
    if has_any(t, LIST_WORDS):
        return list_diseases(), False
    if has_any(t, PHOTO_WORDS):
        return PHOTO_TIPS, False
    if state["last"] and has_any(t, ADVICE_WORDS):
        return advice_for_last(state["last"]), False
    key = match_disease(t)
    if key:
        return describe_disease(key), False
    return free_answer(text, state), False


def chat():
    print("=" * 60)
    print("Xin chào! Mình là trợ lý phân loại bệnh lá nhãn.")
    if llm_enabled():
        print(f"Chế độ: Claude ({LLM_MODEL}) trả lời câu hỏi tự do. "
              "Ảnh chỉ được xử lý trên máy bạn.")
    else:
        print("Chế độ: offline, chỉ trả lời các câu hỏi theo mẫu.")
    print("Gõ 'giúp' để xem hướng dẫn, 'thoát' để kết thúc.")
    print("=" * 60)

    state = {"last": None, "history": []}
    while True:
        try:
            text = input("\nBạn: ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nTạm biệt!")
            break
        if not text:
            continue
        try:
            reply, done = respond(text, state)
        except (Exception, SystemExit) as e:
            reply, done = f"Có lỗi xảy ra: {e}. Bạn thử lại nhé.", False
        print(f"Trợ lý: {reply}")
        if done:
            break


# =====================================================================
# 10. TENSORFLOW / TENSORFLOW.JS  (commands: tfjs-train, tfjs-test, tfjs-export)
# =====================================================================
# A separate pipeline for the web: train with Keras, then convert to TensorFlow.js so that
# it runs in the browser. If TensorFlow cannot be installed locally, run it on Google Colab.
TF_MODEL_PATH = Path("longan_tf.keras")
TF_META_PATH = Path("longan_tf_meta.json")
SAVED_MODEL_DIR = Path("longan_saved_model")
WEB_DIR = Path("docs")  # GitHub Pages reads from the docs/ folder
WEB_MODEL_DIR = WEB_DIR / "model"
WEB_LABELS_PATH = WEB_DIR / "labels.json"
TF_HEAD_EPOCHS = 8                  # stage 1: train only the classification head
TF_FINE_EPOCHS = 12                 # stage 2: unfreeze the backbone
TF_LR_HEAD = 1e-3
TF_LR_FINE = 1e-5


def _import_tf():
    try:
        import tensorflow as tf
    except ImportError:
        raise SystemExit("Chưa cài TensorFlow. Chạy: python -m pip install tensorflow "
                         "(hoặc chạy trên Google Colab).")
    return tf


def _load_meta():
    if not TF_META_PATH.exists():
        raise SystemExit(f"Không tìm thấy '{TF_META_PATH}'. Hãy chạy 'tfjs-train' trước.")
    return json.loads(TF_META_PATH.read_text(encoding="utf-8"))


def _list_split(split):
    """List the photos of one split. Classes are in alphabetical order, like ImageFolder."""
    base = DATA_DIR / split
    classes = sorted(p.name for p in base.iterdir() if p.is_dir())
    files, labels = [], []
    for idx, cls in enumerate(classes):
        for f in sorted((base / cls).iterdir()):
            if f.suffix.lower() in IMG_EXT:
                files.append(str(f))
                labels.append(idx)
    return classes, files, labels


def _make_dataset(tf, files, labels, num_classes, augment):
    S = IMG_SIZE

    def gen():
        # Read with PIL so the EXIF rotation (phone photos) is applied exactly as in longan_ai.py.
        for path, y in zip(files, labels):
            img = load_rgb(path).resize((S, S), Image.BILINEAR)
            yield np.asarray(img, dtype=np.uint8), np.int32(y)

    ds = tf.data.Dataset.from_generator(
        gen,
        output_signature=(
            tf.TensorSpec((S, S, 3), tf.uint8),
            tf.TensorSpec((), tf.int32),
        ),
    )
    if augment:
        ds = ds.shuffle(len(files), seed=SEED, reshuffle_each_iteration=True)

    def preprocess(x, y):
        x = tf.cast(x, tf.float32)  # keep the 0..255 range; Rescaling is inside the model
        if augment:
            scale = tf.random.uniform([], 0.8, 1.0)
            side = tf.cast(tf.round(scale * S), tf.int32)
            x = tf.image.random_crop(x, size=[side, side, 3])
            x = tf.image.resize(x, [S, S])
            x = tf.image.random_flip_left_right(x)
            x = tf.image.random_flip_up_down(x)
            x = x * tf.random.uniform([], 0.75, 1.25)
            x = tf.image.random_contrast(x, 0.75, 1.25)
            x = tf.clip_by_value(x, 0.0, 255.0)
        return x, tf.one_hot(y, num_classes)

    ds = ds.map(preprocess, num_parallel_calls=tf.data.AUTOTUNE)
    return ds.batch(BATCH_SIZE).prefetch(tf.data.AUTOTUNE)


def _build_tf_model(tf, num_classes):
    base = tf.keras.applications.MobileNetV2(
        input_shape=(IMG_SIZE, IMG_SIZE, 3), include_top=False, weights="imagenet")
    base.trainable = False
    inputs = tf.keras.Input(shape=(IMG_SIZE, IMG_SIZE, 3), name="image")
    # Map pixels 0..255 to [-1, 1] as MobileNetV2 requires. The browser only needs to send raw pixels.
    x = tf.keras.layers.Rescaling(1.0 / 127.5, offset=-1.0)(inputs)
    x = base(x, training=False)
    x = tf.keras.layers.GlobalAveragePooling2D()(x)
    x = tf.keras.layers.Dropout(0.2)(x)
    outputs = tf.keras.layers.Dense(num_classes, activation="softmax", name="probs")(x)
    return tf.keras.Model(inputs, outputs, name="longan_mobilenet_v2"), base


def _macro_f1_callback(tf, val_ds, num_classes):
    """Save the best model by validation macro-F1, same as the PyTorch version."""

    class BestMacroF1(tf.keras.callbacks.Callback):
        def __init__(self):
            super().__init__()
            self.best = -1.0

        def on_epoch_end(self, epoch, logs=None):
            y_true, y_pred = [], []
            for x, y in val_ds:
                y_pred += np.argmax(self.model.predict(x, verbose=0), axis=1).tolist()
                y_true += np.argmax(y.numpy(), axis=1).tolist()
            f1 = f1_score(y_true, y_pred, labels=list(range(num_classes)),
                          average="macro", zero_division=0)
            if logs is not None:
                logs["val_macro_f1"] = f1
            print(f"  val_macro_F1 = {f1:.4f}")
            if f1 > self.best:
                self.best = f1
                self.model.save(TF_MODEL_PATH)

    return BestMacroF1()


def tfjs_train():
    tf = _import_tf()
    set_seed(SEED)
    for split in ("train", "val"):
        if not (DATA_DIR / split).exists():
            raise SystemExit(f"Chưa có data/{split}. Hãy chạy 'split' trước.")

    classes, tr_files, tr_labels = _list_split("train")
    v_classes, va_files, va_labels = _list_split("val")
    if len(classes) < 2:
        raise SystemExit("Cần ít nhất 2 lớp để huấn luyện.")
    if v_classes != classes:
        raise SystemExit(f"Tên lớp train {classes} và val {v_classes} không khớp.")
    if classes != ACTIVE_CLASSES:
        raise SystemExit(
            f"Nhãn trong data/train {classes} không khớp phạm vi cuộc thi {ACTIVE_CLASSES}. "
            "Hãy tạo lại dữ liệu bằng 'python stem_data.py split'."
        )
    n = len(classes)
    counts = Counter(tr_labels)
    val_counts = Counter(va_labels)
    for i, c in enumerate(classes):
        if counts[i] == 0 or val_counts[i] == 0:
            raise SystemExit(f"Thiếu ảnh cho lớp '{c}' ở train hoặc val.")
    if REJECT_CLASS not in classes:
        print(f"Cảnh báo: thiếu lớp '{REJECT_CLASS}'. Mô hình có thể gán nhãn bệnh "
              "cho ảnh không phải lá nhãn.")
    print("Các lớp:", classes)
    print("Số ảnh train theo lớp:", {c: counts[i] for i, c in enumerate(classes)})

    # Class weights: rarer classes count more in the loss.
    total = len(tr_labels)
    class_weight = {i: total / (n * counts[i]) for i in range(n)}

    train_ds = _make_dataset(tf, tr_files, tr_labels, n, augment=True)
    val_ds = _make_dataset(tf, va_files, va_labels, n, augment=False)
    model, base = _build_tf_model(tf, n)
    cb = _macro_f1_callback(tf, val_ds, n)
    loss = tf.keras.losses.CategoricalCrossentropy(label_smoothing=LABEL_SMOOTHING)

    print("\n--- Giai đoạn 1: chỉ huấn luyện lớp phân loại ---")
    model.compile(optimizer=tf.keras.optimizers.Adam(TF_LR_HEAD), loss=loss, metrics=["accuracy"])
    model.fit(train_ds, validation_data=val_ds, epochs=TF_HEAD_EPOCHS,
              class_weight=class_weight, callbacks=[cb], verbose=2)

    print("\n--- Giai đoạn 2: mở khóa backbone, học với lr rất nhỏ ---")
    base.trainable = True
    for layer in base.layers:
        if isinstance(layer, tf.keras.layers.BatchNormalization):
            layer.trainable = False  # keep BatchNorm frozen
    model.compile(optimizer=tf.keras.optimizers.Adam(TF_LR_FINE), loss=loss, metrics=["accuracy"])
    model.fit(train_ds, validation_data=val_ds, epochs=TF_FINE_EPOCHS,
              class_weight=class_weight, callbacks=[cb], verbose=2)

    TF_META_PATH.write_text(json.dumps({
        "classes": classes,
        "img_size": IMG_SIZE,
        "threshold": CONF_THRESHOLD,
        "reject_class": REJECT_CLASS,
        "disease_info": DISEASE_INFO,
    }, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nVal macro-F1 tốt nhất: {cb.best:.4f}. Đã lưu {TF_MODEL_PATH} và {TF_META_PATH}")


def tfjs_test():
    tf = _import_tf()
    if not TF_MODEL_PATH.exists():
        raise SystemExit(f"Không tìm thấy '{TF_MODEL_PATH}'. Hãy chạy 'tfjs-train' trước.")
    if not (DATA_DIR / "test").exists():
        raise SystemExit("Không tìm thấy data/test. Hãy chạy 'split' trước.")
    meta = _load_meta()
    classes = meta["classes"]
    t_classes, t_files, t_labels = _list_split("test")
    if t_classes != classes:
        raise SystemExit(f"Lớp trong data/test {t_classes} không khớp mô hình {classes}")
    if not t_files:
        raise SystemExit("data/test chưa có ảnh.")

    ds = _make_dataset(tf, t_files, t_labels, len(classes), augment=False)
    model = tf.keras.models.load_model(TF_MODEL_PATH)
    y_true, y_pred, y_conf = [], [], []
    for x, y in ds:
        probs = model.predict(x, verbose=0)
        y_pred += np.argmax(probs, axis=1).tolist()
        y_conf += probs.max(axis=1).tolist()
        y_true += np.argmax(y.numpy(), axis=1).tolist()

    label_ids = list(range(len(classes)))
    acc = sum(a == b for a, b in zip(y_true, y_pred)) / len(y_true)
    macro_f1 = f1_score(y_true, y_pred, labels=label_ids, average="macro", zero_division=0)
    print(f"\n=== KẾT QUẢ KIỂM THỬ MÔ HÌNH KERAS ({len(y_true)} ảnh) ===")
    print(f"Test accuracy: {acc:.2%} | Test macro-F1: {macro_f1:.4f}\n")
    print(classification_report(y_true, y_pred, labels=label_ids, target_names=classes,
                                digits=4, zero_division=0))
    print("Ma trận nhầm lẫn (hàng = nhãn thật, cột = dự đoán)")
    print("Thứ tự lớp:", classes)
    print(confusion_matrix(y_true, y_pred, labels=label_ids))
    wrong = [i for i in range(len(y_true)) if y_true[i] != y_pred[i]]
    with open(TEST_ERRORS_PATH, "w", encoding="utf-8", newline="") as fh:
        writer = csv.writer(fh)
        writer.writerow(["file", "nhan_that", "nhan_du_doan", "do_tin_cay"])
        for i in wrong:
            writer.writerow([t_files[i], classes[y_true[i]], classes[y_pred[i]], f"{y_conf[i]:.4f}"])
    print(f"Số ảnh dự đoán sai: {len(wrong)}. Danh sách chi tiết: {TEST_ERRORS_PATH}")
    thr = meta.get("threshold", CONF_THRESHOLD)
    answered = [i for i in range(len(y_true)) if y_conf[i] >= thr]
    right = sum(1 for i in answered if y_true[i] == y_pred[i])
    acc_ans = f"{right / len(answered):.2%}" if answered else "-"
    print(f"Ở ngưỡng {thr:.2f} (đã chọn trên data/val): trả lời {len(answered)}/{len(y_true)} ảnh, "
          f"chính xác trên ảnh được trả lời: {acc_ans}")


def sweep_thresholds(confs, preds, trues, grid=None):
    """For each threshold: the share of photos answered, the accuracy on those photos, and the number of wrong answers."""
    if grid is None:
        grid = [round(0.50 + 0.05 * i, 2) for i in range(10)]
    n = len(confs)
    rows = []
    for t in grid:
        idx = [i for i in range(n) if confs[i] >= t]
        correct = sum(1 for i in idx if preds[i] == trues[i])
        rows.append({
            "threshold": t,
            "coverage": len(idx) / n if n else 0.0,
            "accuracy": correct / len(idx) if idx else None,
            "wrong": len(idx) - correct,
        })
    return rows


def choose_threshold(rows, target_acc=CALIB_TARGET_ACC, min_coverage=CALIB_MIN_COVERAGE):
    """The lowest threshold that reaches the target accuracy and coverage, so that as many results as possible are kept."""
    ok = [r for r in rows
          if r["accuracy"] is not None and r["accuracy"] >= target_acc and r["coverage"] >= min_coverage]
    return min(ok, key=lambda r: r["threshold"])["threshold"] if ok else None


def tfjs_calibrate(apply=False):
    """Calibrate the confidence threshold on data/val. Never use data/test to choose the threshold."""
    _import_tf()
    if not TF_MODEL_PATH.exists():
        raise SystemExit(f"Không tìm thấy '{TF_MODEL_PATH}'. Hãy chạy 'tfjs-train' trước.")
    if not (DATA_DIR / "val").exists():
        raise SystemExit("Không tìm thấy data/val.")
    import tensorflow as tf
    meta = _load_meta()
    classes = meta["classes"]
    v_classes, v_files, v_labels = _list_split("val")
    if v_classes != classes:
        raise SystemExit(f"Lớp trong data/val {v_classes} không khớp mô hình {classes}")

    model = tf.keras.models.load_model(TF_MODEL_PATH)
    ds = _make_dataset(tf, v_files, v_labels, len(classes), augment=False)
    confs, preds, trues = [], [], []
    for x, y in ds:
        probs = model.predict(x, verbose=0)
        preds += np.argmax(probs, axis=1).tolist()
        confs += probs.max(axis=1).tolist()
        trues += np.argmax(y.numpy(), axis=1).tolist()

    rows = sweep_thresholds(confs, preds, trues)
    print(f"\n=== HIỆU CHỈNH NGƯỠNG TRÊN data/val ({len(trues)} ảnh) ===")
    print(f"{'Ngưỡng':>8} {'Độ phủ':>8} {'Chính xác':>10} {'Số sai':>7}")
    for r in rows:
        acc = "-" if r["accuracy"] is None else f"{r['accuracy']:.2%}"
        print(f"{r['threshold']:>8.2f} {r['coverage']:>8.2%} {acc:>10} {r['wrong']:>7}")

    best = choose_threshold(rows)
    if best is None:
        print(f"\nChưa có ngưỡng nào đạt chính xác ≥ {CALIB_TARGET_ACC:.0%} với độ phủ ≥ "
              f"{CALIB_MIN_COVERAGE:.0%}. Cần thêm dữ liệu hoặc xem lại các ảnh bị nhầm.")
        return None
    print(f"\nNgưỡng đề xuất: {best:.2f}")
    if apply:
        meta["threshold"] = best
        TF_META_PATH.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Đã ghi ngưỡng {best:.2f} vào {TF_META_PATH}. Chạy lại 'tfjs-export' để cập nhật web.")
    else:
        print("Chạy 'python longan_ai.py tfjs-calibrate --apply' để ghi ngưỡng này.")
    return best


def tfjs_export():
    tf = _import_tf()
    if not TF_MODEL_PATH.exists():
        raise SystemExit(f"Không tìm thấy '{TF_MODEL_PATH}'. Hãy chạy 'tfjs-train' trước.")
    converter = shutil.which("tensorflowjs_converter")
    if converter is None:
        raise SystemExit("Chưa tìm thấy lệnh tensorflowjs_converter. Hãy chạy: "
                         "python -m pip install tensorflowjs, rồi kiểm tra thư mục Scripts "
                         "của Python đã nằm trong PATH (hoặc chạy trên Google Colab).")
    meta = _load_meta()

    model = tf.keras.models.load_model(TF_MODEL_PATH)
    shutil.rmtree(SAVED_MODEL_DIR, ignore_errors=True)
    model.export(str(SAVED_MODEL_DIR))  # SavedModel is the input for the converter

    shutil.rmtree(WEB_MODEL_DIR, ignore_errors=True)
    WEB_MODEL_DIR.mkdir(parents=True, exist_ok=True)
    subprocess.run([converter, "--input_format=tf_saved_model",
                    str(SAVED_MODEL_DIR), str(WEB_MODEL_DIR)], check=True)

    # The web page reads the labels, thresholds and advice from this file, the same source as the Python version.
    WEB_LABELS_PATH.write_text(json.dumps({
        "classes": meta["classes"],
        "img_size": meta["img_size"],
        "threshold": meta["threshold"],
        "reject_class": meta["reject_class"],
        "disease_info": {k: v for k, v in meta["disease_info"].items() if k in meta["classes"]},
    }, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"Đã tạo mô hình TensorFlow.js: {WEB_MODEL_DIR / 'model.json'}")
    print(f"Đã tạo nhãn cho web: {WEB_LABELS_PATH}")
    print(f"Mở {WEB_DIR} bằng máy chủ cục bộ: cd {WEB_DIR} && python -m http.server 8000")


# =====================================================================
# 11. PROGRAM ENTRY POINT
# =====================================================================
def main():
    # Allow a quick call: python longan_ai.py anh.jpg
    if len(sys.argv) == 2 and Path(sys.argv[1]).is_file():
        sys.argv.insert(1, "predict")

    parser = argparse.ArgumentParser(description="Phân loại bệnh lá nhãn bằng MobileNetV2.")
    sub = parser.add_subparsers(dest="cmd", metavar="lệnh")
    sub.add_parser("chat", help="Trò chuyện với trợ lý (mặc định khi không có lệnh)")
    sub.add_parser("split", help="Chia data/raw thành train/val/test (chỉ chạy một lần)")
    sub.add_parser("train", help="Huấn luyện và lưu checkpoint tốt nhất")
    sub.add_parser("test", help="Đánh giá trên data/test")
    sub.add_parser("export", help="Xuất ONNX và file nhãn cho web")
    sub.add_parser("tfjs-train", help="Huấn luyện bằng Keras (cho TensorFlow.js)")
    sub.add_parser("tfjs-test", help="Đánh giá mô hình Keras trên data/test")
    sub.add_parser("tfjs-export", help="Chuyển sang TensorFlow.js vào thư mục docs/")
    p_cal = sub.add_parser("tfjs-calibrate", help="Hiệu chỉnh ngưỡng tin cậy trên data/val")
    p_cal.add_argument("--apply", action="store_true", help="Ghi ngưỡng đề xuất vào meta")
    sub.add_parser("all", help="Chạy train, test và export")
    p = sub.add_parser("predict", help="Dự đoán một ảnh")
    p.add_argument("image", help="Đường dẫn ảnh")
    args = parser.parse_args()

    if args.cmd in (None, "chat"):
        chat()
    elif args.cmd == "split":
        split_dataset()
    elif args.cmd == "train":
        train()
    elif args.cmd == "test":
        test()
    elif args.cmd == "export":
        export_onnx()
    elif args.cmd == "predict":
        predict(args.image)
    elif args.cmd == "tfjs-train":
        tfjs_train()
    elif args.cmd == "tfjs-test":
        tfjs_test()
    elif args.cmd == "tfjs-export":
        tfjs_export()
    elif args.cmd == "tfjs-calibrate":
        tfjs_calibrate(apply=args.apply)
    elif args.cmd == "all":
        train()
        if (DATA_DIR / "test").exists():
            test()
        else:
            print("Bỏ qua test: chưa có data/test.")
        export_onnx()


if __name__ == "__main__":
    main()
