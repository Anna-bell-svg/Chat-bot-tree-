import { stripDiacritics } from "./textUtils.ts";

export interface MillionDimItem {
  id: string;
  labelVi: string;
  labelEn: string;
  shortVi: string;
  shortEn: string;
  cueVi: string;
  cueEn: string;
  kw: readonly string[];
}

export interface MillionCoords {
  topic: number; // 0..9
  variety: number; // 0..9
  part: number; // 0..9
  symptom: number; // 0..9
  season: number; // 0..9
  angle: number; // 0..9
}

export type MillionFilters = {
  [K in keyof MillionCoords]?: number | null;
};

export interface MillionQaItem {
  id: string; // e.g. "#000001"
  index: number; // 0..999_999
  coords: MillionCoords;
  topicId: string;
  qVi: string;
  qEn: string;
  aVi: string;
  aEn: string;
  tagsVi: string[];
  tagsEn: string[];
}

export interface SynthesizedAnswer {
  id: string;
  matchedIndex: number;
  qVi: string;
  qEn: string;
  aVi: string;
  aEn: string;
  tagsVi: string[];
  tagsEn: string[];
  detectedFactors: number;
  safetyTriggered: boolean;
  isCounterfactual: boolean;
  isComparison: boolean;
  isOutOfScope: boolean;
  confidenceLabelVi: string;
  confidenceLabelEn: string;
}

export const MILLION_TOPICS: readonly MillionDimItem[] = [
  {
    id: "nhan_dien",
    labelVi: "Nhận diện chổi rồng",
    labelEn: "Spotting symptoms",
    shortVi: "Nhận diện",
    shortEn: "Spot",
    cueVi: "nhìn dấu hiệu để sàng lọc sớm chổi rồng",
    cueEn: "check signs for early witches' broom screening",
    kw: ["nhan dien", "dau hieu", "trieu chung", "choi rong", "spot", "symptom", "identify", "broom"],
  },
  {
    id: "nguyen_nhan",
    labelVi: "Nguyên nhân & lây lan",
    labelEn: "Causes & spread",
    shortVi: "Nguyên nhân",
    shortEn: "Cause",
    cueVi: "tìm hiểu nguyên nhân và đường lây giữa các cành/cây",
    cueEn: "understand possible causes and spread paths",
    kw: ["nguyen nhan", "lay", "nhen", "con trung", "mat ghep", "cause", "spread", "mite", "vector"],
  },
  {
    id: "xu_ly",
    labelVi: "Xử lý ban đầu an toàn",
    labelEn: "Safe first response",
    shortVi: "Xử lý",
    shortEn: "Action",
    cueVi: "xử lý bước đầu an toàn, không vội dùng thuốc",
    cueEn: "take safe initial steps without rushing into chemicals",
    kw: ["xu ly", "cat", "tia", "danh dau", "khoanh vung", "ve sinh keo", "prune", "tag", "handle", "first step"],
  },
  {
    id: "phong_ngua",
    labelVi: "Phòng ngừa & quản lý",
    labelEn: "Prevention & hygiene",
    shortVi: "Phòng ngừa",
    shortEn: "Prevent",
    cueVi: "giảm rủi ro lặp lại cho cả vườn",
    cueEn: "lower recurrence risk across the orchard",
    kw: ["phong", "ngua", "cach ly", "co dai", "thong thoang", "prevent", "hygiene", "canopy", "isolate"],
  },
  {
    id: "cham_soc",
    labelVi: "Chăm sóc phục hồi",
    labelEn: "Care & recovery",
    shortVi: "Chăm sóc",
    shortEn: "Care",
    cueVi: "cân đối nước, dinh dưỡng hữu cơ và sức cây",
    cueEn: "balance watering, organic care, and tree vigor",
    kw: ["cham soc", "tuoi", "phan", "bon", "re", "phuc hoi", "water", "drain", "fertiliz", "care", "recover"],
  },
  {
    id: "thoi_tiet",
    labelVi: "Thời tiết & mùa vụ",
    labelEn: "Weather & seasons",
    shortVi: "Thời tiết",
    shortEn: "Weather",
    cueVi: "đánh giá ảnh hưởng thời tiết dễ gây nhầm lẫn triệu chứng",
    cueEn: "account for weather stress that mimics disease signs",
    kw: ["thoi tiet", "mua dam", "mua mua", "troi mua", "sau mua", "dang mua", "nang nong", "suong mu", "gio manh", "han han", "weather", "rain", "heat", "drought", "season"],
  },
  {
    id: "chup_anh",
    labelVi: "Chụp ảnh & đọc kết quả",
    labelEn: "Photos & screening",
    shortVi: "Chụp ảnh",
    shortEn: "Photo",
    cueVi: "chụp đúng góc để sàng lọc rõ ràng nhất",
    cueEn: "capture clear angles for reliable screening",
    kw: ["chup", "anh", "mo", "nguoc sang", "camera", "tin cay", "photo", "blur", "backlit", "confidence"],
  },
  {
    id: "an_toan",
    labelVi: "An toàn & khuyến nông",
    labelEn: "Safety & extension",
    shortVi: "Khuyến nông",
    shortEn: "Extension",
    cueVi: "giữ an toàn hóa chất và phối hợp cán bộ khuyến nông",
    cueEn: "stay chemically safe and coordinate with extension staff",
    kw: ["an toan", "khuyen nong", "thuoc", "hoa hoc", "lieu", "bvtv", "safety", "extension", "chemical", "dose"],
  },
  {
    id: "tinh_huong_kho",
    labelVi: "Tình huống khó / bất ngờ",
    labelEn: "Edge & surprise cases",
    shortVi: "Ca khó",
    shortEn: "Edge case",
    cueVi: "tháo gỡ các tình huống éo le, nhiều yếu tố chồng lấp",
    cueEn: "untangle tricky overlapping or contradictory field cases",
    kw: ["cau hoi kho", "tinh huong kho", "ca kho", "dau hieu la", "bieu hien la", "khac la", "bat ngo", "mau thuan", "ngo doc", "weird", "tricky", "conflict", "overlap"],
  },
  {
    id: "giong_dac_biet",
    labelVi: "Giống & mô hình vườn",
    labelEn: "Varieties & setups",
    shortVi: "Mô hình",
    shortEn: "Setup",
    cueVi: "áp dụng linh hoạt theo giống nhãn và cách trồng thực tế",
    cueEn: "adapt checks to your specific variety and orchard setup",
    kw: ["giong", "mo hinh", "chau", "san thuong", "xen canh", "variety", "potted", "rooftop", "intercrop"],
  },
] as const;

export const MILLION_VARIETIES: readonly MillionDimItem[] = [
  {
    id: "HC",
    labelVi: "Nhãn Hương chi (HC)",
    labelEn: "Hương chi longan (HC)",
    shortVi: "Hương chi",
    shortEn: "Hương chi",
    cueVi: "lá thuôn dài, tán khá dày nên dễ khuất chồi bên trong",
    cueEn: "narrow elongated leaves with a dense inner canopy",
    kw: ["huong chi", "hc"],
  },
  {
    id: "DP",
    labelVi: "Nhãn Đường phèn (DP)",
    labelEn: "Đường phèn longan (DP)",
    shortVi: "Đường phèn",
    shortEn: "Đường phèn",
    cueVi: "cần soi kỹ lá non và chùm hoa vì dễ nhầm stress sinh lý",
    cueEn: "check young flush and panicles carefully against stress",
    kw: ["duong phen", "dp"],
  },
  {
    id: "CV",
    labelVi: "Nhãn Cùi vân / cùi cổ (CV)",
    labelEn: "Cùi vân / heirloom longan (CV)",
    shortVi: "Cùi vân",
    shortEn: "Cùi vân",
    cueVi: "cây lâu năm thường có cành cao, nên gắn thẻ đánh dấu vị trí rõ",
    cueEn: "mature tall trees benefit from ribbon tagging by branch",
    kw: ["cui van", "cui co", "cv"],
  },
  {
    id: "MT",
    labelVi: "Nhãn Miền thiết (MT)",
    labelEn: "Miền thiết longan (MT)",
    shortVi: "Miền thiết",
    shortEn: "Miền thiết",
    cueVi: "ra lộc khá khỏe nên cần theo dõi kỹ đợt chồi non đầu vụ",
    cueEn: "vigorous flushes deserve close checks early in the season",
    kw: ["mien thiet", "mt"],
  },
  {
    id: "SN",
    labelVi: "Nhãn Siêu ngọt (SN)",
    labelEn: "Siêu ngọt longan (SN)",
    shortVi: "Siêu ngọt",
    shortEn: "Siêu ngọt",
    cueVi: "chụp đủ cả lá non lẫn lá bánh tẻ để không lệch đánh giá",
    cueEn: "capture both young and mid-branch mature leaves",
    kw: ["sieu ngot", "sn"],
  },
  {
    id: "T1",
    labelVi: "Nhãn T1",
    labelEn: "T1 longan",
    shortVi: "Nhãn T1",
    shortEn: "T1",
    cueVi: "nên so sánh cành nghi ngờ với cành khỏe cùng hướng nắng",
    cueEn: "compare suspect shoots with healthy shoots on the same side",
    kw: ["nhan t1", "t1"],
  },
  {
    id: "HY",
    labelVi: "Nhãn lồng Hưng Yên",
    labelEn: "Hưng Yên cage longan",
    shortVi: "Hưng Yên",
    shortEn: "Hưng Yên",
    cueVi: "theo dõi chặt giai đoạn chuyển lạnh sang ấm đầu xuân",
    cueEn: "watch closely during spring warming transitions",
    kw: ["hung yen", "nhan long"],
  },
  {
    id: "ID",
    labelVi: "Nhãn Idor / E-do",
    labelEn: "Idor / E-do longan",
    shortVi: "Idor / E-do",
    shortEn: "Idor",
    cueVi: "bộ tán thấp dễ kiểm tra sát từng chùm hoa và chồi nách",
    cueEn: "lower canopy makes inspecting flower clusters easier",
    kw: ["idor", "e-do", "ido", "edo"],
  },
  {
    id: "CHAU",
    labelVi: "Nhãn trồng chậu / sân thượng",
    labelEn: "Potted / rooftop longan",
    shortVi: "Trồng chậu",
    shortEn: "Potted",
    cueVi: "dễ sốc nước và nóng rễ hơn cây ngoài vườn nên phải loại trừ trước",
    cueEn: "root heat and water swings frequently mimic leaf curl",
    kw: ["trong chau", "san thuong", "chau", "ban cong", "potted", "rooftop", "balcony"],
  },
  {
    id: "XEN",
    labelVi: "Vườn nhãn xen canh cây khác",
    labelEn: "Intercropped longan orchard",
    shortVi: "Xen canh",
    shortEn: "Intercrop",
    cueVi: "kiểm tra cả cây chắn gió, cây xen canh để loại trừ nguồn sâu chích hút",
    cueEn: "inspect neighboring companion plants for shared sucking pests",
    kw: ["xen canh", "cay khac", "intercrop", "mixed orchard"],
  },
] as const;

export const MILLION_PARTS: readonly MillionDimItem[] = [
  {
    id: "la_non",
    labelVi: "lá non mới ra",
    labelEn: "newly emerged young leaves",
    shortVi: "Lá non",
    shortEn: "Young leaf",
    cueVi: "lá non rất nhạy cảm với cả chổi rồng lẫn thời tiết và côn trùng",
    cueEn: "young leaves react quickly to disease, weather, and pests",
    kw: ["la non", "loc non", "young leaf", "flush"],
  },
  {
    id: "la_banh_te",
    labelVi: "lá bánh tẻ giữa cành",
    labelEn: "mature mid-branch leaves",
    shortVi: "Lá bánh tẻ",
    shortEn: "Mature leaf",
    cueVi: "đây là vùng đối chiếu chuẩn nhất để so màu xanh và gân lá",
    cueEn: "best baseline region for comparing leaf color and veins",
    kw: ["banh te", "giua canh", "mature leaf", "mid branch"],
  },
  {
    id: "la_gia",
    labelVi: "lá già phía trong tán",
    labelEn: "older inner-canopy leaves",
    shortVi: "Lá già",
    shortEn: "Old leaf",
    cueVi: "lá già vàng hoặc rụng nhẹ có thể do thiếu sáng chứ chưa hẳn bệnh",
    cueEn: "slight yellowing inside shade often stems from low light",
    kw: ["la gia", "trong tan", "old leaf", "inner canopy"],
  },
  {
    id: "choi_dinh",
    labelVi: "chồi đỉnh / ngọn cây",
    labelEn: "apical shoots / tips",
    shortVi: "Chồi ngọn",
    shortEn: "Shoot tip",
    cueVi: "vùng dễ thấy nhất hiện tượng chùn đốt và xoăn chùm dạng chổi",
    cueEn: "primary spot where bunched broom-like dwarfing appears",
    kw: ["choi", "ngon", "dinh", "shoot", "tip", "bud"],
  },
  {
    id: "chum_hoa",
    labelVi: "chùm hoa đang phát triển",
    labelEn: "developing flower clusters",
    shortVi: "Chùm hoa",
    shortEn: "Flowers",
    cueVi: "hoa xoăn thành chùm xanh bất thường cần giữ nguyên hiện trạng để kiểm tra",
    cueEn: "keep unusually curled green clusters intact for inspection",
    kw: ["chum hoa", "ra hoa", "bong nhan", "hoa nhan", "flower", "panicle", "blossom"],
  },
  {
    id: "nach_canh",
    labelVi: "nách cành & chồi phụ",
    labelEn: "branch axils & side shoots",
    shortVi: "Nách cành",
    shortEn: "Axil",
    cueVi: "nơi thường phát sinh nhiều chồi phụ mọc chen chúc bất thường",
    cueEn: "frequent starting zone for crowded secondary shoots",
    kw: ["nach", "choi phu", "axil", "side shoot"],
  },
  {
    id: "canh_cap_2",
    labelVi: "cành cấp 2–3 đang mang tán",
    labelEn: "secondary canopy branches",
    shortVi: "Cành cấp 2–3",
    shortEn: "Branch",
    cueVi: "so sánh độ đồng đều giữa cành bệnh và cành khỏe cùng độ cao",
    cueEn: "compare vigor against healthy branches at equal height",
    kw: ["canh cap", "nhanh", "canh", "branch", "limb"],
  },
  {
    id: "goc_re",
    labelVi: "gốc & vùng rễ bề mặt",
    labelEn: "trunk base & surface roots",
    shortVi: "Gốc / rễ",
    shortEn: "Roots",
    cueVi: "úng hoặc nghẹt rễ thường khiến cả tán héo rủ và chậm ra lộc",
    cueEn: "waterlogging or root stress commonly stalls the whole flush",
    kw: ["goc", "re", "dat", "root", "trunk", "soil"],
  },
  {
    id: "toan_tan",
    labelVi: "toàn bộ tán cây",
    labelEn: "whole tree canopy",
    shortVi: "Toàn tán",
    shortEn: "Whole tree",
    cueVi: "giúp phân biệt triệu chứng cục bộ một cành hay toàn cây bị stress",
    cueEn: "distinguishes localized branch issues from whole-tree stress",
    kw: ["toan cay", "toan tan", "ca cay", "whole tree", "canopy"],
  },
  {
    id: "cay_giong",
    labelVi: "cây giống / mắt ghép mới",
    labelEn: "young sapling / fresh graft",
    shortVi: "Cây giống",
    shortEn: "Sapling",
    cueVi: "nên cách ly theo dõi riêng trước khi đem trồng chung vào vườn chính",
    cueEn: "quarantine and monitor separately before orchard planting",
    kw: ["cay giong", "mat ghep", "ghep", "sapling", "graft", "scion"],
  },
] as const;

export const MILLION_SYMPTOMS: readonly MillionDimItem[] = [
  {
    id: "xoan_chum",
    labelVi: "lá xoăn chùm dày đặc dạng chổi",
    labelEn: "tightly bunched broom-like leaf curl",
    shortVi: "Xoăn chùm",
    shortEn: "Broom curl",
    cueVi: "dấu hiệu cảnh báo cao — không nên bỏ qua nhưng vẫn cần đối chiếu thêm",
    cueEn: "high-priority warning sign — verify carefully before acting",
    kw: ["xoan", "chum", "choi rong", "bien dang", "rut", "curl", "bunch", "broom", "crinkl"],
  },
  {
    id: "vang_gan_xanh",
    labelVi: "vàng nhạt nhưng gân vẫn xanh",
    labelEn: "pale yellowing with green veins",
    shortVi: "Vàng gân xanh",
    shortEn: "Chlorosis",
    cueVi: "rất hay nhầm với thiếu vi lượng (sắt/kẽm) hoặc pH đất lệch",
    cueEn: "often confused with micronutrient stress or soil pH drift",
    kw: ["la vang", "vang la", "chuyen vang", "ua vang", "heo vang", "gan xanh", "bac mau", "thieu sat", "thieu chat", "yellow", "pale", "vein", "chlorosis"],
  },
  {
    id: "chay_mep",
    labelVi: "mép lá cháy nâu sau nắng gắt",
    labelEn: "brown scorched leaf edges after heat",
    shortVi: "Cháy mép",
    shortEn: "Leaf scorch",
    cueVi: "thường liên quan nắng nóng, gió khô hoặc tưới lệch giờ hơn là chổi rồng",
    cueEn: "commonly linked to heat, dry wind, or irrigation timing",
    kw: ["chay", "kho mep", "nau", "chay la", "scorch", "brown edge", "burn"],
  },
  {
    id: "rung_dom",
    labelVi: "rụng lá non kèm đốm lạ",
    labelEn: "young leaf drop with unusual spots",
    shortVi: "Rụng & đốm",
    shortEn: "Spots/drop",
    cueVi: "cần chụp rõ cả mặt trên và mặt dưới lá vì có thể là nấm hoặc tác nhân khác",
    cueEn: "photograph both leaf sides since spots may suggest other causes",
    kw: ["rung", "dom", "cham", "thoi", "drop", "spot", "lesion"],
  },
  {
    id: "nhen_rep",
    labelVi: "lá biến dạng kèm nhện/rệp sáp",
    labelEn: "deformed leaves with mites or scales",
    shortVi: "Có nhện/rệp",
    shortEn: "Mites/pests",
    cueVi: "soi kính lúp hoặc phóng to mặt dưới lá non để thấy dịch hại chích hút",
    cueEn: "inspect leaf undersides closely for tiny sucking pests",
    kw: ["nhen", "rep", "long nhung", "con trung", "bo tri", "mite", "scale", "aphid", "pest"],
  },
  {
    id: "dung_khung",
    labelVi: "chồi đứng khựng sau cắt tỉa",
    labelEn: "stalled shoot growth after pruning",
    shortVi: "Chồi khựng",
    shortEn: "Stalled",
    cueVi: "kiểm tra độ ẩm gốc và vết cắt xem có bị khô hoặc nhiễm bẩn dụng cụ không",
    cueEn: "check root moisture and cut cleanliness before assuming disease",
    kw: ["khung", "cham lon", "khong ra loc", "cut", "stall", "dwarf", "slow"],
  },
  {
    id: "mot_canh",
    labelVi: "chỉ bị đúng 1 cành hướng Tây",
    labelEn: "only one west-facing branch affected",
    shortVi: "Lệch 1 cành",
    shortEn: "1 branch",
    cueVi: "giúp khoanh vùng rất tốt: so sánh nắng chiếu trực tiếp và vết xước thân cành",
    cueEn: "compare direct afternoon sun exposure and bark injury",
    kw: ["mot canh", "1 canh", "huong tay", "cuc bo", "one branch", "west", "single"],
  },
  {
    id: "ngo_doc_phan",
    labelVi: "giống triệu chứng ngộ độc phân bón",
    labelEn: "resembles fertilizer burn or overdose",
    shortVi: "Nghi phân",
    shortEn: "Fert. burn",
    cueVi: "hỏi lại lịch bón 2 tuần gần nhất để tránh kết luận nhầm là bệnh",
    cueEn: "review the last 2 weeks of feeding before assuming disease",
    kw: ["ngo doc", "bon qua lieu", "phan la", "soc phan", "overdose", "fertilizer burn", "toxicity"],
  },
  {
    id: "cay_moi_mua",
    labelVi: "lạ ở cây mới mua từ vườn khác",
    labelEn: "unusual sign on newly bought stock",
    shortVi: "Cây mới về",
    shortEn: "New stock",
    cueVi: "ưu tiên tách riêng khỏi vườn hiện có ít nhất 2–4 tuần để theo dõi",
    cueEn: "isolate separately from the main orchard for 2–4 weeks",
    kw: ["moi mua", "vuon khac", "hang xom", "moi trong", "new plant", "bought", "neighbor"],
  },
  {
    id: "app_chua_chac",
    labelVi: "lá trông khỏe nhưng app báo chưa chắc",
    labelEn: "looks healthy but app says uncertain",
    shortVi: "Chưa chắc",
    shortEn: "Uncertain",
    cueVi: "thường do ánh sáng ngược, nền lá rối hoặc ảnh chụp hơi xa",
    cueEn: "usually caused by glare, cluttered background, or distance",
    kw: ["chua chac", "sai", "nham ket qua", "low confidence", "uncertain", "wrong result", "tin cay thap"],
  },
] as const;

export const MILLION_SEASONS: readonly MillionDimItem[] = [
  {
    id: "mua_dam",
    labelVi: "mưa dầm ẩm cao kéo dài",
    labelEn: "prolonged heavy rain & humidity",
    shortVi: "Mưa dầm",
    shortEn: "Heavy rain",
    cueVi: "ẩm kéo dài dễ gây úng rễ tạm thời và phát sinh nấm mặt lá",
    cueEn: "sustained wetness raises waterlogging and fungal pressure",
    kw: ["mua dam", "mua mua", "troi mua", "sau mua", "dang mua", "am cao", "am uot", "rain", "humid", "wet"],
  },
  {
    id: "nang_nong",
    labelVi: "nắng nóng gay gắt trên 37°C",
    labelEn: "intense heat above 37°C",
    shortVi: "Nắng nóng",
    shortEn: "Heatwave",
    cueVi: "lá non dễ rủ và xoăn nhẹ buổi trưa rồi hồi lại chiều mát",
    cueEn: "young leaves curl briefly at noon and recover by evening",
    kw: ["nang nong", "nang gat", "37", "nong", "heat", "hot", "sun"],
  },
  {
    id: "suong_lanh",
    labelVi: "sương muối / lạnh khô đầu năm",
    labelEn: "cool dry mist / early-year frost",
    shortVi: "Lạnh khô",
    shortEn: "Cool dry",
    cueVi: "mép lá dễ táp nhẹ và chồi chậm bung, không vội nhầm chổi rồng",
    cueEn: "tips stall and edges redden slightly during cold snaps",
    kw: ["suong", "lanh", "ret", "mua dong", "frost", "cold", "mist"],
  },
  {
    id: "gio_lon",
    labelVi: "gió lớn làm dập mép lá",
    labelEn: "strong winds bruising leaf margins",
    shortVi: "Gió lớn",
    shortEn: "High wind",
    cueVi: "vết rách cơ học thường không tạo chùm chồi nhỏ xoăn dày",
    cueEn: "wind tears rarely produce dense dwarf broom clusters",
    kw: ["gio", "bao", "giong", "wind", "storm", "bruise"],
  },
  {
    id: "giao_mua",
    labelVi: "giao mùa nắng mưa thất thường",
    labelEn: "erratic seasonal transitions",
    shortVi: "Giao mùa",
    shortEn: "Transition",
    cueVi: "giai đoạn nhạy cảm nhất khiến cây dễ đồng thời ra lộc yếu và gặp sâu hại",
    cueEn: "swings often trigger weak flushes alongside pest flare-ups",
    kw: ["giao mua", "chuyen mua", "that thuong", "transition", "erratic"],
  },
  {
    id: "ra_hoa",
    labelVi: "đang ra hoa / đậu trái non",
    labelEn: "flowering / young fruit set",
    shortVi: "Ra hoa/trái",
    shortEn: "Flowering",
    cueVi: "hạn chế tối đa tác động mạnh lên cả tán; chỉ đánh dấu và hỏi khuyến nông",
    cueEn: "avoid harsh pruning; tag suspect clusters and consult experts",
    kw: ["ra hoa", "lam bong", "dau trai", "nuoi trai", "hoa", "flower", "fruit set"],
  },
  {
    id: "sau_thu_hoach",
    labelVi: "sau thu hoạch đang phục hồi",
    labelEn: "post-harvest recovery stage",
    shortVi: "Sau thu hoạch",
    shortEn: "Post-harvest",
    cueVi: "thời điểm thuận lợi để tỉa tán thông thoáng và dọn sạch cành bệnh cũ",
    cueEn: "ideal window for gentle canopy cleanup and monitoring",
    kw: ["thu hoach", "phuc hoi", "cat canh", "post harvest", "recovery"],
  },
  {
    id: "cay_to",
    labelVi: "cây tơ 1–2 năm tuổi",
    labelEn: "young 1–2 year old tree",
    shortVi: "Cây tơ",
    shortEn: "Young tree",
    cueVi: "sức chịu đựng còn yếu nên ưu tiên quan sát sát và chăm gốc êm",
    cueEn: "lower stress buffer — prioritize gentle root care and tracking",
    kw: ["cay to", "cay con", "1 nam", "2 nam", "young tree", "juvenile"],
  },
  {
    id: "han_nuoc",
    labelVi: "hạn thiếu nước kéo dài",
    labelEn: "extended dry spell / drought",
    shortVi: "Khô hạn",
    shortEn: "Drought",
    cueVi: "thiếu nước làm lá nhỏ và cứng; thử tưới đủ ấm ẩm 3–5 ngày rồi chụp lại",
    cueEn: "drought shrinks leaves; re-check after steady watering",
    kw: ["han", "thieu nuoc", "kho han", "drought", "dry"],
  },
  {
    id: "dat_trung",
    labelVi: "đất trũng thoát nước kém",
    labelEn: "low-lying poorly drained soil",
    shortVi: "Đất trũng",
    shortEn: "Poor drain",
    cueVi: "khơi rãnh thoát nước trước khi nghĩ tới can thiệp phức tạp khác",
    cueEn: "restore drainage before escalating to other interventions",
    kw: ["dat trung", "ung", "dong nuoc", "thoat nuoc", "waterlog", "drainage"],
  },
] as const;

export const MILLION_ANGLES: readonly MillionDimItem[] = [
  {
    id: "phan_biet",
    labelVi: "phân biệt nhanh với tác nhân dễ nhầm",
    labelEn: "tell apart quickly from look-alikes",
    shortVi: "Phân biệt",
    shortEn: "Compare",
    cueVi: "đối chiếu 2 điểm then chốt: mật độ chùm lá và phản ứng sau khi bù nước/nắng",
    cueEn: "compare cluster density and recovery after water/shade",
    kw: ["phan biet", "khac gi", "nham", "so sanh", "distinguish", "compare", "difference", "vs"],
  },
  {
    id: "cat_ngay",
    labelVi: "có nên cắt bỏ ngay không",
    labelEn: "whether to prune immediately",
    shortVi: "Cắt ngay?",
    shortEn: "Prune now?",
    cueVi: "không cắt ồ ạt khi chưa rõ; gắn thẻ vị trí và chụp đối chứng trước",
    cueEn: "avoid hasty heavy pruning; tag and photograph first",
    kw: ["co nen cat", "cat bo", "tia ngay", "prune", "cut now", "remove"],
  },
  {
    id: "lay_lan",
    labelVi: "nguy cơ lây sang cây kế bên",
    labelEn: "risk of spreading to neighbors",
    shortVi: "Nguy cơ lây",
    shortEn: "Spread risk",
    cueVi: "theo dõi vòng ngoài 2–3 cây lân cận và luôn lau sạch kéo giữa mỗi cây",
    cueEn: "inspect 2–3 adjacent trees and sanitize tools between trees",
    kw: ["lay sang", "ke ben", "lan rong", "nguy co", "spread", "neighbor", "contagious"],
  },
  {
    id: "khong_thuoc",
    labelVi: "bước an toàn không dùng thuốc hóa học",
    labelEn: "safe non-chemical first steps",
    shortVi: "Không thuốc",
    shortEn: "Non-chem",
    cueVi: "ưu tiên vệ sinh dụng cụ, gom lá bệnh kín và cải thiện độ thoáng tán",
    cueEn: "prioritize sanitation, sealed disposal, and canopy airflow",
    kw: ["khong dung thuoc", "tu nhien", "sinh hoc", "an toan", "non chemical", "organic", "no spray"],
  },
  {
    id: "chup_chuan",
    labelVi: "cách chụp ảnh sàng lọc rõ nhất",
    labelEn: "best photo setup for screening",
    shortVi: "Chụp chuẩn",
    shortEn: "Best photo",
    cueVi: "chụp 1 ảnh sát chồi/lá nền thoáng + 1 ảnh toàn cành dưới ánh sáng dịu",
    cueEn: "take one crisp close-up plus one wider branch shot in soft light",
    kw: ["chup sao", "goc chup", "anh ro", "photo tip", "how to photograph", "angle"],
  },
  {
    id: "goi_khuyen_nong",
    labelVi: "khi nào bắt buộc gọi khuyến nông",
    labelEn: "when extension officers must be called",
    shortVi: "Gọi KN",
    shortEn: "Call ext.",
    cueVi: "khi dấu hiệu lan sang nhiều cành, lặp lại ở cây kế bên hoặc rơi vào lúc ra hoa",
    cueEn: "when signs spread across branches, neighbors, or flowering shoots",
    kw: ["khi nao goi", "khuyen nong", "tram bvtv", "call extension", "officer", "expert"],
  },
  {
    id: "tiet_kiem",
    labelVi: "cách làm tiết kiệm công và chi phí nhất",
    labelEn: "most cost-effective practical approach",
    shortVi: "Tiết kiệm",
    shortEn: "Low cost",
    cueVi: "đánh dấu bằng dây màu và kiểm tra theo lịch giúp tránh cắt nhầm hoặc làm lại",
    cueEn: "color tagging and scheduled checks prevent wasted effort",
    kw: ["tiet kiem", "re", "don gian", "it cong", "cheap", "low cost", "simple"],
  },
  {
    id: "theo_doi",
    labelVi: "cách theo dõi lại sau 7–14 ngày",
    labelEn: "how to re-check after 7–14 days",
    shortVi: "Theo dõi 14n",
    shortEn: "14d check",
    cueVi: "chụp lại đúng góc đã đánh dấu sau 1–2 tuần để xem lá có tự giãn không",
    cueEn: "re-photograph the exact tagged shoot after 1–2 weeks",
    kw: ["7 ngay", "14 ngay", "theo doi", "bao lau", "recheck", "monitor", "week"],
  },
  {
    id: "ghi_chep",
    labelVi: "mẹo ghi chép đối chiếu mùa sau",
    labelEn: "notes to keep for next season",
    shortVi: "Ghi chép",
    shortEn: "Record",
    cueVi: "lưu mã giống, bộ phận, thời điểm thời tiết và ảnh gốc để so sánh nhanh",
    cueEn: "log variety code, plant part, weather note, and baseline photo",
    kw: ["ghi chep", "luu lai", "so sanh mua", "record", "log", "journal", "track"],
  },
  {
    id: "phan_bien",
    labelVi: "nếu tôi làm ngược lại thì có sao không",
    labelEn: "what happens if I do the opposite",
    shortVi: "Phản biện",
    shortEn: "What if?",
    cueVi: "làm vội hoặc bỏ mặc đều dễ tăng rủi ro lây lan hoặc tốn công phục hồi hơn",
    cueEn: "rushing or ignoring signs raises spread risk and recovery cost",
    kw: ["lam nguoc", "neu toi", "mac ke", "khong lam gi", "tai sao khong", "what if", "opposite", "ignore", "why not"],
  },
] as const;

export const MILLION_BASE = 10;
export const MILLION_TOTAL = 1_000_000;

export function encodeMillionCoords(c: MillionCoords): number {
  const clamp = (n: number) => Math.max(0, Math.min(9, Math.trunc(n)));
  return (
    clamp(c.topic) * 100_000 +
    clamp(c.variety) * 10_000 +
    clamp(c.part) * 1_000 +
    clamp(c.symptom) * 100 +
    clamp(c.season) * 10 +
    clamp(c.angle)
  );
}

export function decodeMillionIndex(rawIndex: number): MillionCoords {
  const idx =
    ((Math.trunc(rawIndex) % MILLION_TOTAL) + MILLION_TOTAL) % MILLION_TOTAL;
  return {
    topic: Math.floor(idx / 100_000) % 10,
    variety: Math.floor(idx / 10_000) % 10,
    part: Math.floor(idx / 1_000) % 10,
    symptom: Math.floor(idx / 100) % 10,
    season: Math.floor(idx / 10) % 10,
    angle: idx % 10,
  };
}

export function formatMillionId(index: number): string {
  const n = Math.max(1, Math.min(MILLION_TOTAL, Math.trunc(index) + 1));
  return `#${String(n).padStart(7, "0")}`;
}

function getSpecificGuidanceVi(c: MillionCoords): string {
  const angleIdx = c.angle;
  const symptom = MILLION_SYMPTOMS[c.symptom]!;
  const season = MILLION_SEASONS[c.season]!;
  const variety = MILLION_VARIETIES[c.variety]!;
  const part = MILLION_PARTS[c.part]!;

  if (angleIdx === 0) {
    return `Bạn đặt ${part.labelVi} đang ${symptom.labelVi} cạnh một cành khỏe của ${variety.labelVi} cùng hướng nắng. Nếu sau vài ngày điều tiết lại yếu tố ${season.labelVi} mà lá non vẫn cuộn chùm chặt không giãn thì cần nghi ngờ cao hơn; ngược lại, nếu lá giãn dần thì nhiều khả năng là sốc sinh lý.`;
  }
  if (angleIdx === 1) {
    return `Chưa nên cắt bỏ hàng loạt ngay lúc đang ${season.labelVi}. Trước hết bạn gắn dây đánh dấu đúng vị trí ${part.labelVi}, chụp ảnh cận và hỏi thêm cán bộ khuyến nông nếu dấu hiệu giống chổi rồng; chỉ khi được xác nhận mới khoanh vùng cắt gọn và vệ sinh kéo giữa mỗi cây.`;
  }
  if (angleIdx === 2) {
    return `Để giảm nguy cơ lây quanh ${variety.labelVi}, bạn kiểm tra thêm 2–3 cây kế bên ở cùng độ cao ${part.labelVi}, tránh chạm trực tiếp rồi sang cây khác và lau sạch dụng cụ cắt bằng cồn/xà phòng sau mỗi lượt thao tác.`;
  }
  if (angleIdx === 3) {
    return `Các bước an toàn không dùng thuốc hóa học gồm: giữ tán thông thoáng, gom sạch cành lá rơi nghi nhiễm vào túi kín, cân đối lại nước trong bối cảnh ${season.labelVi} và không tự pha chế thuốc khi chưa có hướng dẫn chuyên môn.`;
  }
  if (angleIdx === 4) {
    return `Bạn chụp 2 tấm dưới ánh sáng dịu (tránh ngược nắng trưa): 1 tấm sát ${part.labelVi} thấy rõ ${symptom.labelVi} trên nền thoáng, và 1 tấm lùi ra xa để đối chiếu tổng thể tán ${variety.labelVi}.`;
  }
  if (angleIdx === 5) {
    return `Bạn nên liên hệ trạm khuyến nông địa phương ngay nếu ${symptom.labelVi} lan sang nhiều cành, lặp lại ở cây kế bên, xuất hiện trên cây giống mới hoặc trùng giai đoạn ${season.labelVi} nhạy cảm.`;
  }
  if (angleIdx === 6) {
    return `Cách tiết kiệm công nhất là chỉ đánh dấu 3–5 điểm nghi ngờ trên ${variety.labelVi} bằng dây màu sáng, ưu tiên xử lý vệ sinh gọn đúng chỗ đang ${symptom.labelVi} thay vì can thiệp dàn trải cả vườn.`;
  }
  if (angleIdx === 7) {
    return `Sau 7–14 ngày, bạn quay lại đúng vị trí ${part.labelVi} đã đánh dấu và chụp cùng góc máy để so sánh. Nếu chồi mới vẫn xoăn cứng khi điều kiện ${season.labelVi} đã dịu hơn, bạn gửi ảnh lại kèm lịch sử theo dõi cho khuyến nông.`;
  }
  if (angleIdx === 8) {
    return `Bạn ghi lại ngắn gọn: mã giống (${variety.id}), vị trí (${part.shortVi}), tình trạng (${symptom.shortVi}), thời tiết (${season.shortVi}) và ngày chụp ảnh. Chỉ vài dòng vậy thôi nhưng mùa sau đối chiếu lại rất nhanh.`;
  }
  return `Nếu bỏ qua hoàn toàn hoặc tự ý xử lý ngược lại (ví dụ cắt tỉa ồ ạt lúc ${season.labelVi} hoặc tự pha thuốc không rõ liều), bạn dễ làm cây suy thêm, mất cơ hội đối chiếu triệu chứng thật và tăng rủi ro lây sang các cây ${variety.labelVi} xung quanh.`;
}

function getSpecificGuidanceEn(c: MillionCoords): string {
  const angleIdx = c.angle;
  const symptom = MILLION_SYMPTOMS[c.symptom]!;
  const season = MILLION_SEASONS[c.season]!;
  const variety = MILLION_VARIETIES[c.variety]!;
  const part = MILLION_PARTS[c.part]!;

  if (angleIdx === 0) {
    return `Compare the affected ${part.labelEn} showing ${symptom.labelEn} beside a healthy ${variety.labelEn} shoot on the same sunny side. If new leaves stay tightly bunched even after ${season.labelEn} eases, treat it as higher risk; if leaves flatten out, stress is more likely.`;
  }
  if (angleIdx === 1) {
    return `Avoid rushing into heavy pruning during ${season.labelEn}. Tag the suspect ${part.labelEn} first, capture a crisp close-up, and consult local extension staff before making wide cuts; always sanitize shears between trees.`;
  }
  if (angleIdx === 2) {
    return `Inspect 2–3 neighboring ${variety.labelEn} trees at similar height around the ${part.labelEn}, avoid brushing suspect tissue against clean trees, and wipe tools thoroughly after each tree.`;
  }
  if (angleIdx === 3) {
    return `Safe non-chemical steps: improve canopy airflow, seal fallen suspect clippings in a bag, stabilize moisture during ${season.labelEn}, and never mix unverified pesticides.`;
  }
  if (angleIdx === 4) {
    return `Take 2 shots in soft diffused light (avoid harsh backlit glare): one close-up of ${part.labelEn} showing ${symptom.labelEn}, plus one wider branch frame showing overall ${variety.labelEn} vigor.`;
  }
  if (angleIdx === 5) {
    return `Reach out to your local agricultural extension office if ${symptom.labelEn} spreads to multiple branches, appears on neighbors, affects new stock, or overlaps sensitive ${season.labelEn} growth.`;
  }
  if (angleIdx === 6) {
    return `The lowest-cost move is tagging 3–5 representative spots on your ${variety.labelEn} with bright tape and tracking them consistently instead of intervening across the whole orchard prematurely.`;
  }
  if (angleIdx === 7) {
    return `Re-photograph the exact tagged ${part.labelEn} in 7–14 days from the same angle. If fresh shoots remain tightly curled once ${season.labelEn} stabilizes, escalate the comparison to extension staff.`;
  }
  if (angleIdx === 8) {
    return `Keep a quick note of variety (${variety.id}), part (${part.shortEn}), symptom (${symptom.shortEn}), weather (${season.shortEn}), and photo date so you can compare across seasons easily.`;
  }
  return `Doing the opposite — either ignoring spreading signs or aggressively pruning/spraying during ${season.labelEn} — increases stress on ${variety.labelEn}, hides diagnostic clues, and raises recovery effort.`;
}

export function generateMillionQaByIndex(rawIndex: number): MillionQaItem {
  const index =
    ((Math.trunc(rawIndex) % MILLION_TOTAL) + MILLION_TOTAL) % MILLION_TOTAL;
  const c = decodeMillionIndex(index);
  const topic = MILLION_TOPICS[c.topic]!;
  const variety = MILLION_VARIETIES[c.variety]!;
  const part = MILLION_PARTS[c.part]!;
  const symptom = MILLION_SYMPTOMS[c.symptom]!;
  const season = MILLION_SEASONS[c.season]!;
  const angle = MILLION_ANGLES[c.angle]!;
  const id = formatMillionId(index);

  const qVi = `[${topic.shortVi}] ${variety.labelVi} bị ${symptom.labelVi} ở ${part.labelVi} khi đang ${season.labelVi} — tôi muốn biết ${angle.labelVi}?`;
  const qEn = `[${topic.shortEn}] ${variety.labelEn} shows ${symptom.labelEn} on ${part.labelEn} during ${season.labelEn} — ${angle.labelEn}?`;

  const aVi = [
    `1) Phân tích nhanh (${topic.labelVi}): Với ${variety.labelVi} (${variety.cueVi}), tình trạng ${symptom.labelVi} ở ${part.labelVi} trong điều kiện ${season.labelVi} cần xem xét kỹ vì ${symptom.cueVi}. Đồng thời ${season.cueVi}.`,
    `2) Hướng xử lý & kiểm tra an toàn: ${getSpecificGuidanceVi(c)}`,
    `3) Khuyến nghị an toàn: Đây là sàng lọc tham khảo ban đầu, tôi không kê liều thuốc hóa học. Nếu nghi chổi rồng hoặc dấu hiệu lan rộng, bạn hãy liên hệ cán bộ khuyến nông địa phương để xác nhận chính thức nhé.`,
  ].join("\n\n");

  const aEn = [
    `1) Quick analysis (${topic.labelEn}): On ${variety.labelEn} (${variety.cueEn}), ${symptom.labelEn} at ${part.labelEn} during ${season.labelEn} deserves careful screening because ${symptom.cueEn}. Also note: ${season.cueEn}.`,
    `2) Safe check & action: ${getSpecificGuidanceEn(c)}`,
    `3) Safety reminder: This is initial screening guidance only — I never prescribe chemical doses. If witches' broom is suspected or symptoms spread, please consult a local agricultural extension officer.`,
  ].join("\n\n");

  return {
    id,
    index,
    coords: c,
    topicId: topic.id,
    qVi,
    qEn,
    aVi,
    aEn,
    tagsVi: [
      topic.shortVi,
      variety.shortVi,
      part.shortVi,
      symptom.shortVi,
      season.shortVi,
      angle.shortVi,
    ],
    tagsEn: [
      topic.shortEn,
      variety.shortEn,
      part.shortEn,
      symptom.shortEn,
      season.shortEn,
      angle.shortEn,
    ],
  };
}

const DIM_STRIDES = [100_000, 10_000, 1_000, 100, 10, 1] as const;
const DIM_KEYS: readonly (keyof MillionCoords)[] = [
  "topic",
  "variety",
  "part",
  "symptom",
  "season",
  "angle",
] as const;

export function countFilteredMillion(filters: MillionFilters): number {
  let total = 1;
  for (const key of DIM_KEYS) {
    const val = filters[key];
    if (val === undefined || val === null || val < 0 || val > 9) {
      total *= MILLION_BASE;
    }
  }
  return total;
}

export function getFilteredMillionItems(
  filters: MillionFilters,
  offset: number,
  limit: number
): { total: number; items: MillionQaItem[] } {
  const fixedCoords: Array<number | null> = DIM_KEYS.map((k) => {
    const v = filters[k];
    return v !== undefined && v !== null && v >= 0 && v <= 9 ? Math.trunc(v) : null;
  });

  const freePositions: number[] = [];
  let baseIndex = 0;
  for (let d = 0; d < 6; d += 1) {
    const fixed = fixedCoords[d];
    const stride = DIM_STRIDES[d]!;
    if (fixed !== null && fixed !== undefined) {
      baseIndex += fixed * stride;
    } else {
      freePositions.push(d);
    }
  }

  const total = Math.pow(MILLION_BASE, freePositions.length);
  const start = Math.max(0, Math.min(total, Math.trunc(offset)));
  const end = Math.min(total, start + Math.max(0, Math.trunc(limit)));

  const items: MillionQaItem[] = [];
  for (let rank = start; rank < end; rank += 1) {
    let rem = rank;
    let idx = baseIndex;
    for (let p = freePositions.length - 1; p >= 0; p -= 1) {
      const dimPos = freePositions[p]!;
      const digit = rem % MILLION_BASE;
      rem = Math.floor(rem / MILLION_BASE);
      idx += digit * DIM_STRIDES[dimPos]!;
    }
    items.push(generateMillionQaByIndex(idx));
  }

  return { total, items };
}

export function pickRandomHardMillionIndex(seed?: number): number {
  const r = () => (seed !== undefined ? Math.abs(Math.sin(seed + 1.37)) : Math.random());
  const hardTopics = [8, 0, 2, 5, 7, 9];
  const hardSymptoms = [0, 1, 4, 6, 7, 9];
  const hardAngles = [0, 1, 3, 5, 7, 9];
  const t = hardTopics[Math.floor((seed !== undefined ? Math.abs(Math.sin(seed * 1.1)) : Math.random()) * hardTopics.length)] ?? 8;
  const v = Math.floor((seed !== undefined ? Math.abs(Math.sin(seed * 2.3)) : Math.random()) * 10) % 10;
  const p = Math.floor((seed !== undefined ? Math.abs(Math.sin(seed * 3.7)) : Math.random()) * 10) % 10;
  const s = hardSymptoms[Math.floor((seed !== undefined ? Math.abs(Math.sin(seed * 5.1)) : Math.random()) * hardSymptoms.length)] ?? 0;
  const se = Math.floor(r() * 10) % 10;
  const a = hardAngles[Math.floor((seed !== undefined ? Math.abs(Math.sin(seed * 7.9)) : Math.random()) * hardAngles.length)] ?? 9;
  return encodeMillionCoords({
    topic: t,
    variety: v,
    part: p,
    symptom: s,
    season: se,
    angle: a,
  });
}

function hasWordTerm(norm: string, term: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`).test(norm);
}

function matchBestDimension(
  norm: string,
  items: readonly MillionDimItem[]
): { index: number; score: number } {
  let bestIdx = 0;
  let bestScore = 0;
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i]!;
    let score = 0;
    for (const kw of item.kw) {
      if (hasWordTerm(norm, kw)) {
        score += kw.includes(" ") ? 3 : 1.5;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return { index: bestIdx, score: bestScore };
}

export function synthesizeHardQuestionAnswer(
  rawQuery: string,
  language: "vi" | "en"
): SynthesizedAnswer {
  const cleanQuery = rawQuery.trim();
  const norm = stripDiacritics(cleanQuery);

  const topicHit = matchBestDimension(norm, MILLION_TOPICS);
  const varietyHit = matchBestDimension(norm, MILLION_VARIETIES);
  const partHit = matchBestDimension(norm, MILLION_PARTS);
  const symptomHit = matchBestDimension(norm, MILLION_SYMPTOMS);
  const seasonHit = matchBestDimension(norm, MILLION_SEASONS);
  const angleHit = matchBestDimension(norm, MILLION_ANGLES);

  const detectedFactors = [
    topicHit,
    varietyHit,
    partHit,
    symptomHit,
    seasonHit,
    angleHit,
  ].filter((h) => h.score > 0).length;

  const asksChemicalDose =
    /(thuoc|hoa chat|pha bao nhieu|lieu luong|ml\/lit|gram\/lit|phun thuoc|bvtv|pesticide|chemical|dosage|dose|spray mix|how many ml|fungicide|insecticide)/.test(
      norm
    );
  const isCounterfactual =
    /(neu toi|lam nguoc|khong lam gi|mac ke|tai sao khong|vi sao khong|cat het|what if|opposite|ignore|why not|instead)/.test(
      norm
    );
  const isComparison =
    /(nham|khac gi|so sanh|hay la|giong het|vs|compare|difference|distinguish|mistake)/.test(
      norm
    );
  const domainHit =
    /(?:^|[^a-z0-9])(nhan|longan|la nhan|la non|la gia|la xoan|la vang|vang la|choi|ngon|chum hoa|ra hoa|lam bong|canh|re|vuon|cay|xoan|chum|dom|nhen|rep|mua dam|mua mua|nang nong|sau benh|benh|khuyen nong|chup anh|leaf|leaves|shoot|shoots|broom|tree|orchard|curl|curled|mite|rain|heat|photo|stem|app|pesticide|fungicide|insecticide|bvtv|thuoc hoa hoc)(?:$|[^a-z0-9])/.test(
      norm
    );
  const isOutOfScope = !domainHit && !asksChemicalDose;

  const coords: MillionCoords = {
    topic:
      topicHit.score > 0
        ? topicHit.index
        : asksChemicalDose
          ? 7
          : isCounterfactual || isComparison
            ? 8
            : 0,
    variety: varietyHit.score > 0 ? varietyHit.index : 0,
    part: partHit.score > 0 ? partHit.index : 3,
    symptom: symptomHit.score > 0 ? symptomHit.index : 0,
    season: seasonHit.score > 0 ? seasonHit.index : 4,
    angle:
      angleHit.score > 0
        ? angleHit.index
        : isCounterfactual
          ? 9
          : isComparison
            ? 0
            : asksChemicalDose
              ? 3
              : 1,
  };

  const matchedIndex = encodeMillionCoords(coords);
  const baseCard = generateMillionQaByIndex(matchedIndex);

  if (isOutOfScope) {
    return {
      id: "SYNTH-SCOPE",
      matchedIndex,
      qVi: cleanQuery || "Câu hỏi ngoài phạm vi sàng lọc lá nhãn",
      qEn: cleanQuery || "Out-of-scope question",
      aVi: [
        "1) Phạm vi hỗ trợ: Tôi là Nhãn Xanh, chuyên hỗ trợ bạn nhận diện sớm bệnh chổi rồng trên cây nhãn qua ảnh lá/chồi và các tình huống chăm sóc liên quan — câu hỏi vừa rồi nằm ngoài lĩnh vực chuyên môn của tôi nên tôi không đoán bừa nhé.",
        "2) Bạn có thể hỏi thử tôi về: cách phân biệt lá xoăn do chổi rồng hay nắng nóng, xử lý khi nhãn trồng chậu ra hoa bất thường, chụp ảnh lá ngược sáng, hoặc các tình huống éo le ngoài vườn.",
        "3) Nếu câu hỏi của bạn liên quan cây ăn quả khác hoặc sâu bệnh nặng chưa rõ, bạn hãy liên hệ cán bộ khuyến nông địa phương để được xem trực tiếp.",
      ].join("\n\n"),
      aEn: [
        "1) Scope check: I am Nhãn Xanh, focused on early longan witches' broom screening and related orchard care. Your question falls outside my specialty, so I will not guess.",
        "2) Things you can ask me: telling broom curl apart from heat stress, handling tricky flowering-stage symptoms, improving backlit leaf photos, or comparing orchard setups.",
        "3) For other crops or urgent field issues, please consult your local agricultural extension office.",
      ].join("\n\n"),
      tagsVi: ["Ngoài phạm vi", "Trả lời trung thực"],
      tagsEn: ["Out of scope", "Honest redirect"],
      detectedFactors: 0,
      safetyTriggered: false,
      isCounterfactual,
      isComparison,
      isOutOfScope: true,
      confidenceLabelVi: "Ngoài chuyên môn lá nhãn",
      confidenceLabelEn: "Outside longan scope",
    };
  }

  const safetyNoteVi = asksChemicalDose
    ? "3) ⚠️ Lưu ý an toàn hóa chất: Tôi tuyệt đối không tự kê tên thuốc hay liều lượng pha chế bảo vệ thực vật vì dùng sai liều dễ gây cháy lá, kháng thuốc hoặc mất an toàn thực phẩm. Bạn hãy mang mẫu hoặc ảnh rõ đến cán bộ khuyến nông/trạm bảo vệ thực vật địa phương để nhận hướng dẫn chuẩn nhé."
    : "";
  const safetyNoteEn = asksChemicalDose
    ? "3) ⚠️ Chemical safety note: I never prescribe pesticide names or mixing dosages because improper dosing risks leaf burn, resistance, and safety hazards. Please share samples or clear photos with local agricultural extension staff for official guidance."
    : "";

  const extraVi: string[] = [];
  const extraEn: string[] = [];
  if (isCounterfactual) {
    extraVi.push(
      "Với câu hỏi giả định ngược lại, nguyên tắc an toàn nhất là không làm cực đoan (không cắt trụi cả tán, cũng không bỏ mặc khi triệu chứng lan). Bạn nên thử khoanh vùng nhỏ, đánh dấu 1–2 cành và theo dõi phản ứng sau 7–14 ngày."
    );
    extraEn.push(
      "For this 'what-if' scenario, avoid extremes (neither heavy whole-canopy pruning nor ignoring spreading signs). Isolate 1–2 tagged branches and watch the response over 7–14 days."
    );
  }
  if (isComparison) {
    extraVi.push(
      "Mẹo phân biệt nhanh: hãy đặt song song ảnh mặt trên và mặt dưới lá cùng độ cao — chổi rồng thường tạo cụm chồi/lá xoăn dày và chùn đốt kéo dài, còn nắng/phân/sâu chích hút thường đổi đều theo hướng nắng hoặc kèm rệp/vết cháy mép."
    );
    extraEn.push(
      "Quick comparison tip: view both leaf sides alongside a healthy shoot at the same height — witches' broom tends to form persistent dense dwarfed clusters, whereas heat, fertilizer, or pests follow sun exposure or show visible insects/edge scorch."
    );
  }

  const variety = MILLION_VARIETIES[coords.variety]!;
  const part = MILLION_PARTS[coords.part]!;
  const symptom = MILLION_SYMPTOMS[coords.symptom]!;
  const season = MILLION_SEASONS[coords.season]!;

  const aViParts = [
    `1) Phân tích câu hỏi của bạn (${detectedFactors} yếu tố nhận diện): Tôi ghép ngữ cảnh gần nhất với ${variety.labelVi} · ${part.labelVi} · ${symptom.labelVi} · ${season.labelVi} (tham chiếu ${baseCard.id} trong kho 1.000.000 tổ hợp). ${symptom.cueVi}. ${season.cueVi}.`,
    `2) Hướng kiểm tra & xử lý an toàn: ${getSpecificGuidanceVi(coords)}${extraVi.length > 0 ? " " + extraVi.join(" ") : ""}`,
    safetyNoteVi ||
      "3) Khuyến nghị an toàn: Kết quả này chỉ là sàng lọc tham khảo ban đầu, không thay thế chẩn đoán chính thức. Nếu triệu chứng lan nhanh hoặc bạn chưa yên tâm, hãy gửi ảnh cận hoặc trao đổi với cán bộ khuyến nông địa phương nhé.",
  ];

  const aEnParts = [
    `1) Analysis (${detectedFactors} factors detected): Closest match is ${variety.labelEn} · ${part.labelEn} · ${symptom.labelEn} · ${season.labelEn} (ref ${baseCard.id} in the 1,000,000 matrix). ${symptom.cueEn}. ${season.cueEn}.`,
    `2) Safe check & action: ${getSpecificGuidanceEn(coords)}${extraEn.length > 0 ? " " + extraEn.join(" ") : ""}`,
    safetyNoteEn ||
      "3) Safety note: This is initial screening guidance only, not an official diagnosis. If symptoms spread or remain unclear, please send a close-up photo or consult your local agricultural extension office.",
  ];

  const confVi = asksChemicalDose
    ? "Rào chắn an toàn hóa chất"
    : detectedFactors >= 3
      ? "Suy luận đa yếu tố sát ngữ cảnh"
      : detectedFactors >= 1
        ? "Suy luận theo tình huống gần nhất"
        : "Phân tích tình huống tổng hợp";
  const confEn = asksChemicalDose
    ? "Chemical safety guardrail"
    : detectedFactors >= 3
      ? "High-context multi-factor reasoning"
      : detectedFactors >= 1
        ? "Contextual reasoning match"
        : "General edge-case synthesis";

  return {
    id: `SYNTH-${baseCard.id.slice(1)}`,
    matchedIndex,
    qVi: cleanQuery,
    qEn: cleanQuery,
    aVi: aViParts.join("\n\n"),
    aEn: aEnParts.join("\n\n"),
    tagsVi: [
      ...(asksChemicalDose ? ["An toàn thuốc"] : []),
      ...(isCounterfactual ? ["Phản biện"] : []),
      ...(isComparison ? ["So sánh"] : []),
      ...baseCard.tagsVi.slice(1, 5),
    ],
    tagsEn: [
      ...(asksChemicalDose ? ["Safety guard"] : []),
      ...(isCounterfactual ? ["What-if"] : []),
      ...(isComparison ? ["Compare"] : []),
      ...baseCard.tagsEn.slice(1, 5),
    ],
    detectedFactors,
    safetyTriggered: asksChemicalDose,
    isCounterfactual,
    isComparison,
    isOutOfScope: false,
    confidenceLabelVi: confVi,
    confidenceLabelEn: confEn,
  };
}
