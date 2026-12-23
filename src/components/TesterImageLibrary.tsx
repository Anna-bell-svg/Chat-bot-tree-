import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  AlertTriangle,
  Check,
  FolderOpen,
  Loader2,
  ScanSearch,
  Trash2,
  Upload,
} from "lucide-react";
import { getLocalizedClassName } from "@/src/lib/i18n";
import type { AppLanguage } from "@/src/lib/storage";
import {
  buildTesterImageRecord,
  clearAllTesterImages,
  deleteTesterImage,
  formatStorageBytes,
  listTesterImages,
  putTesterImage,
  updateTesterImageMeta,
  type TesterImageRecord,
  type TesterImageSplit,
} from "@/src/lib/testerLibraryDb";
import { ACTIVE_CLASSES, type ActiveClassKey } from "@/src/shared/longan";
import type { FarmerSample } from "@/src/lib/farmerSamples";

type LibraryFilter = "all" | ActiveClassKey | "split_ref" | "split_test";

interface TesterImageLibraryProps {
  language: AppLanguage;
  onSelectSample: (sample: FarmerSample) => void;
  onCountChange?: (count: number) => void;
}

export function TesterImageLibrary({
  language,
  onSelectSample,
  onCountChange,
}: TesterImageLibraryProps) {
  const isEn = language === "en";
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [items, setItems] = useState<TesterImageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);

  const [defaultLabel, setDefaultLabel] = useState<ActiveClassKey>("choi_rong");
  const [defaultSplit, setDefaultSplit] = useState<TesterImageSplit>("test");
  const [autoStemEnabled, setAutoStemEnabled] = useState(true);

  const [uploadProgress, setUploadProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  const [filter, setFilter] = useState<LibraryFilter>("all");
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const loadLibrary = async () => {
    setLoading(true);
    setDbError(null);
    try {
      const records = await listTesterImages();
      setItems(records);
      onCountChange?.(records.length);
    } catch (err) {
      setDbError(
        err instanceof Error
          ? err.message
          : isEn
            ? "Could not read local IndexedDB image library."
            : "Chưa đọc được thư viện ảnh cục bộ (IndexedDB)."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLibrary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const classLabel = (key: ActiveClassKey) =>
    getLocalizedClassName(language, key, key);

  const counts = useMemo(() => {
    let choiRong = 0;
    let healthy = 0;
    let notLeaf = 0;
    let refCount = 0;
    let testCount = 0;
    let totalBytes = 0;
    for (const item of items) {
      if (item.label === "choi_rong") choiRong += 1;
      else if (item.label === "healthy") healthy += 1;
      else notLeaf += 1;
      if (item.split === "ref") refCount += 1;
      else testCount += 1;
      totalBytes += item.sizeBytes || 0;
    }
    return { choiRong, healthy, notLeaf, refCount, testCount, totalBytes };
  }, [items]);

  const filteredItems = useMemo(() => {
    if (filter === "all") return items;
    if (filter === "split_ref") return items.filter((i) => i.split === "ref");
    if (filter === "split_test") return items.filter((i) => i.split === "test");
    return items.filter((i) => i.label === filter);
  }, [items, filter]);

  const handleBatchUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = "";
    if (selected.length === 0) return;

    setUploadNotice(null);
    setDbError(null);
    setConfirmClearAll(false);
    setUploadProgress({ done: 0, total: selected.length });

    let addedCount = 0;
    let skippedCount = 0;
    const addedRecords: TesterImageRecord[] = [];

    for (let idx = 0; idx < selected.length; idx += 1) {
      const file = selected[idx];
      if (!file) continue;
      try {
        const record = await buildTesterImageRecord(
          file,
          defaultLabel,
          defaultSplit
        );
        if (!autoStemEnabled && record.autoLabeledFromStem) {
          record.label = defaultLabel;
          record.autoLabeledFromStem = false;
        }
        await putTesterImage(record);
        addedRecords.push(record);
        addedCount += 1;
      } catch {
        skippedCount += 1;
      }
      setUploadProgress({ done: idx + 1, total: selected.length });
    }

    if (addedRecords.length > 0) {
      setItems((prev) => {
        const next = [...addedRecords.reverse(), ...prev];
        onCountChange?.(next.length);
        return next;
      });
    }

    setUploadProgress(null);
    if (skippedCount > 0) {
      setUploadNotice(
        isEn
          ? `Added ${addedCount} photo(s); skipped ${skippedCount} invalid or oversized file(s).`
          : `Đã nạp ${addedCount} ảnh; bỏ qua ${skippedCount} tệp không hợp lệ hoặc quá lớn.`
      );
    } else {
      setUploadNotice(
        isEn
          ? `Added ${addedCount} photo(s) to offline tester library.`
          : `Đã nạp thành công ${addedCount} ảnh vào thư viện offline trên máy.`
      );
    }
  };

  const handleChangeLabel = async (id: string, nextLabel: ActiveClassKey) => {
    try {
      const updated = await updateTesterImageMeta(id, {
        label: nextLabel,
        autoLabeledFromStem: false,
      });
      if (!updated) return;
      setItems((prev) => prev.map((it) => (it.id === id ? updated : it)));
    } catch {
      setDbError(
        isEn ? "Could not update image label." : "Chưa đổi được nhãn ảnh."
      );
    }
  };

  const handleToggleSplit = async (item: TesterImageRecord) => {
    const nextSplit: TesterImageSplit = item.split === "ref" ? "test" : "ref";
    try {
      const updated = await updateTesterImageMeta(item.id, { split: nextSplit });
      if (!updated) return;
      setItems((prev) => prev.map((it) => (it.id === item.id ? updated : it)));
    } catch {
      setDbError(
        isEn
          ? "Could not update image group."
          : "Chưa đổi được nhóm ảnh mẫu/thử."
      );
    }
  };

  const handleDeleteOne = async (id: string) => {
    try {
      await deleteTesterImage(id);
      setItems((prev) => {
        const next = prev.filter((it) => it.id !== id);
        onCountChange?.(next.length);
        return next;
      });
    } catch {
      setDbError(isEn ? "Could not delete image." : "Chưa xóa được ảnh này.");
    }
  };

  const handleClearAll = async () => {
    try {
      await clearAllTesterImages();
      setItems([]);
      onCountChange?.(0);
      setConfirmClearAll(false);
      setUploadNotice(
        isEn
          ? "Cleared all tester photos from this browser."
          : "Đã xóa toàn bộ ảnh tester khỏi trình duyệt này."
      );
    } catch {
      setDbError(
        isEn ? "Could not clear library." : "Chưa xóa được toàn bộ thư viện."
      );
    }
  };

  const handleScreenItem = (item: TesterImageRecord) => {
    onSelectSample({
      id: item.id,
      label: item.fileName,
      caption: `${classLabel(item.label)} · ${item.split === "ref" ? (isEn ? "Reference" : "Mẫu") : isEn ? "Test" : "Thử"}`,
      credit: isEn ? "Tester library (local)" : "Thư viện tester (trên máy)",
      src: item.imageDataUrl,
      alt: item.fileName,
    });
  };

  return (
    <div className="space-y-4">
      {/* Batch upload setup & drop trigger */}
      <div className="space-y-3 rounded-xl border border-[#E4DCCB] bg-[#FBF8F1] p-3.5 sm:p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="text-sm font-semibold text-[#1F241E]">
            {isEn
              ? "Batch upload photos to this device"
              : "Nạp nhiều ảnh cùng lúc vào máy tester"}
          </div>
          <div className="text-xs tabular-nums text-[#525B50]">
            {items.length} {isEn ? "photos" : "ảnh"} ·{" "}
            {formatStorageBytes(counts.totalBytes)}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <label className="space-y-1 text-xs font-semibold text-[#525B50]">
            <span>
              {isEn ? "Default label for new uploads" : "Nhãn mặc định khi nạp"}
            </span>
            <select
              value={defaultLabel}
              onChange={(e) => setDefaultLabel(e.target.value as ActiveClassKey)}
              className="min-h-[44px] w-full rounded-xl border border-[#CFC4AE] bg-white px-3 text-base font-medium text-[#1F241E] focus:border-[#24613A] focus:outline-none"
            >
              {ACTIVE_CLASSES.map((key) => (
                <option key={key} value={key}>
                  {classLabel(key)}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs font-semibold text-[#525B50]">
            <span>{isEn ? "Default group" : "Nhóm mặc định"}</span>
            <select
              value={defaultSplit}
              onChange={(e) =>
                setDefaultSplit(e.target.value as TesterImageSplit)
              }
              className="min-h-[44px] w-full rounded-xl border border-[#CFC4AE] bg-white px-3 text-base font-medium text-[#1F241E] focus:border-[#24613A] focus:outline-none"
            >
              <option value="test">
                {isEn ? "Test set (check AI)" : "Ảnh thử (kiểm tra AI)"}
              </option>
              <option value="ref">
                {isEn ? "Reference set (sample)" : "Ảnh mẫu (đối chiếu)"}
              </option>
            </select>
          </label>
        </div>

        <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 text-xs text-[#525B50] min-[361px]:text-sm">
          <input
            type="checkbox"
            checked={autoStemEnabled}
            onChange={(e) => setAutoStemEnabled(e.target.checked)}
            className="h-4 w-4 accent-[#24613A]"
          />
          <span>
            {isEn
              ? "Auto-assign label from STEM filenames (e.g. DP_CR_LA_0051.jpg)"
              : "Tự gợi ý nhãn theo tên tệp STEM (vd: DP_CR_LA_0051.jpg, HC_K_LA_0012.jpg)"}
          </span>
        </label>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*"
          onChange={(e) => void handleBatchUpload(e)}
          className="sr-only"
          tabIndex={-1}
        />

        <div className="flex flex-col gap-2 min-[420px]:flex-row">
          <button
            type="button"
            disabled={uploadProgress !== null}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#24613A] px-4 text-sm font-semibold text-white transition hover:bg-[#1B4B2C] disabled:opacity-60"
          >
            {uploadProgress ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="tabular-nums">
                  {isEn
                    ? `Processing ${uploadProgress.done}/${uploadProgress.total}...`
                    : `Đang nạp ${uploadProgress.done}/${uploadProgress.total}...`}
                </span>
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                <span>
                  {isEn ? "Select multiple photos" : "Chọn nhiều ảnh từ máy"}
                </span>
              </>
            )}
          </button>

          {items.length > 0 ? (
            confirmClearAll ? (
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleClearAll()}
                  className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-[#A63A2B] px-3.5 text-sm font-semibold text-white hover:bg-[#8E3023]"
                >
                  <Check className="h-4 w-4" />
                  <span>{isEn ? "Confirm clear" : "Xác nhận xóa"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="min-h-[46px] rounded-xl border border-[#CFC4AE] bg-white px-3 text-sm font-semibold text-[#525B50] hover:bg-[#F3EDE0]"
                >
                  {isEn ? "Cancel" : "Hủy"}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-[#D4A49B] bg-white px-3.5 text-sm font-semibold text-[#A63A2B] transition hover:bg-[#FBEAE7]"
              >
                <Trash2 className="h-4 w-4" />
                <span>{isEn ? "Clear all" : "Xóa tất cả"}</span>
              </button>
            )
          ) : null}
        </div>

        <p className="text-xs leading-relaxed text-[#525B50]">
          {isEn
            ? "Stored offline in this browser (IndexedDB). Photos are resized up to 800 px and are not uploaded to Firestore when screened."
            : "Ảnh được lưu offline ngay trong trình duyệt (IndexedDB), tự nén tối đa 800 px và sẽ không đẩy lên kho dữ liệu chung của người dùng khi bấm Thử ngay."}
        </p>

        {uploadNotice ? (
          <div className="rounded-lg bg-[#E7F1EA] px-3 py-2 text-xs font-medium text-[#1B4B2C]">
            {uploadNotice}
          </div>
        ) : null}

        {dbError ? (
          <div className="flex items-start gap-2 rounded-lg border border-[#E2B9B2] bg-[#FBEAE7] px-3 py-2 text-xs text-[#7A271C]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#A63A2B]" />
            <span>{dbError}</span>
          </div>
        ) : null}
      </div>

      {/* Unboxed class summary & filter buttons */}
      {items.length > 0 ? (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs tabular-nums text-[#525B50]">
            <span>
              {classLabel("choi_rong")}:{" "}
              <strong className="text-[#1F241E]">{counts.choiRong}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {classLabel("healthy")}:{" "}
              <strong className="text-[#1F241E]">{counts.healthy}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {classLabel("khong_phai_la_nhan")}:{" "}
              <strong className="text-[#1F241E]">{counts.notLeaf}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isEn ? "Ref/Test" : "Mẫu/Thử"}:{" "}
              <strong className="text-[#1F241E]">
                {counts.refCount}/{counts.testCount}
              </strong>
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { key: "all", vi: `Tất cả (${items.length})`, en: `All (${items.length})` },
                {
                  key: "choi_rong",
                  vi: `Chổi rồng (${counts.choiRong})`,
                  en: `Witches' broom (${counts.choiRong})`,
                },
                {
                  key: "healthy",
                  vi: `Khỏe mạnh (${counts.healthy})`,
                  en: `Healthy (${counts.healthy})`,
                },
                {
                  key: "khong_phai_la_nhan",
                  vi: `Không phải lá (${counts.notLeaf})`,
                  en: `Not leaf (${counts.notLeaf})`,
                },
                {
                  key: "split_ref",
                  vi: `Nhóm mẫu (${counts.refCount})`,
                  en: `Ref (${counts.refCount})`,
                },
                {
                  key: "split_test",
                  vi: `Nhóm thử (${counts.testCount})`,
                  en: `Test (${counts.testCount})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`min-h-[38px] whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold tabular-nums transition ${
                  filter === tab.key
                    ? "border-[#24613A] bg-[#24613A] text-white"
                    : "border-[#E4DCCB] bg-white text-[#525B50] hover:border-[#CFC4AE]"
                }`}
              >
                {isEn ? tab.en : tab.vi}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* Library list / empty / loading */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-8 text-sm text-[#525B50]">
          <Loader2 className="h-4 w-4 animate-spin text-[#24613A]" />
          <span>{isEn ? "Loading local library..." : "Đang mở thư viện..."}</span>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#CFC4AE] bg-[#FBF8F1]/60 px-4 py-8 text-center">
          <FolderOpen className="h-8 w-8 text-[#7A7568]" />
          <div className="text-sm font-semibold text-[#1F241E]">
            {isEn
              ? "No tester photos saved yet"
              : "Chưa có ảnh nào trong thư viện tester"}
          </div>
          <p className="max-w-md text-xs leading-relaxed text-[#525B50]">
            {isEn
              ? "Select multiple field photos above to label and test them offline. Filenames like DP_CR_LA_0051.jpg are auto-tagged."
              : "Bấm \"Chọn nhiều ảnh từ máy\" ở trên để nạp hàng loạt ảnh thực địa, gán nhãn và thử nghiệm. Tên tệp dạng DP_CR_LA_0051.jpg sẽ được tự gợi ý nhãn."}
          </p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-xl bg-[#FBF8F1] px-4 py-6 text-center text-sm text-[#525B50]">
          {isEn
            ? "No photos match this filter."
            : "Không có ảnh nào thuộc nhóm lọc này."}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 min-[361px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#E4DCCB] bg-white"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#F3EDE0]">
                <img
                  src={item.imageDataUrl}
                  alt={item.fileName}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="flex flex-1 flex-col gap-2 p-2.5">
                <div className="min-w-0">
                  <div
                    className="truncate text-xs font-semibold text-[#1F241E]"
                    title={item.fileName}
                  >
                    {item.fileName}
                  </div>
                  <div className="mt-0.5 text-[11px] tabular-nums text-[#525B50]">
                    {formatStorageBytes(item.sizeBytes)}
                    {item.autoLabeledFromStem
                      ? isEn
                        ? " · STEM tag"
                        : " · Tự gợi ý STEM"
                      : ""}
                    {item.varietyName ? ` · ${item.varietyName}` : ""}
                  </div>
                </div>

                <select
                  aria-label={isEn ? "Photo label" : "Nhãn ảnh"}
                  value={item.label}
                  onChange={(e) =>
                    void handleChangeLabel(
                      item.id,
                      e.target.value as ActiveClassKey
                    )
                  }
                  className="min-h-[40px] w-full rounded-lg border border-[#CFC4AE] bg-[#FBF8F1] px-2 text-base font-medium text-[#1F241E] focus:border-[#24613A] focus:outline-none sm:text-xs"
                >
                  {ACTIVE_CLASSES.map((key) => (
                    <option key={key} value={key}>
                      {classLabel(key)}
                    </option>
                  ))}
                </select>

                <div className="mt-auto grid grid-cols-[1fr_auto_auto] gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => handleScreenItem(item)}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg bg-[#24613A] px-2 text-xs font-semibold text-white transition hover:bg-[#1B4B2C]"
                  >
                    <ScanSearch className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      {isEn ? "Test" : "Thử ngay"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleToggleSplit(item)}
                    className="min-h-[40px] whitespace-nowrap rounded-lg border border-[#CFC4AE] bg-[#FBF8F1] px-2 text-xs font-semibold text-[#1F241E] transition hover:bg-[#F3EDE0]"
                    title={
                      isEn
                        ? "Toggle Reference / Test group"
                        : "Đổi nhóm Mẫu / Thử"
                    }
                  >
                    {item.split === "ref"
                      ? isEn
                        ? "Ref"
                        : "Mẫu"
                      : isEn
                        ? "Test"
                        : "Thử"}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleDeleteOne(item.id)}
                    aria-label={isEn ? "Delete photo" : "Xóa ảnh"}
                    className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#E2B9B2] bg-white text-[#A63A2B] transition hover:bg-[#FBEAE7]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
