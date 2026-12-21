import type { ActiveClassKey, ScreeningStatus } from "./longan";

export interface DatasetImage {
  id: string;
  split: "ref" | "test";
  expectedClass: ActiveClassKey;
  src: string;
  titleVi: string;
  titleEn: string;
  captionVi: string;
  captionEn: string;
  credit: string;
  isCrossSpeciesPlaceholder?: boolean;
}

export interface BaselineSimResult {
  label: ActiveClassKey;
  confidence: number;
  status: ScreeningStatus;
  latencyMs: number;
  observationsVi: string[];
  observationsEn: string[];
}

export interface TestDatasetImage extends DatasetImage {
  split: "test";
  baseline: BaselineSimResult;
}

export const REFERENCE_SAMPLES: DatasetImage[] = [
  // 5 ảnh tạm thời cho lớp choi_rong (minh họa triệu chứng chổi rồng thực tế trên Wikimedia Commons)
  {
    id: "ref_cr_01",
    split: "ref",
    expectedClass: "choi_rong",
    src: "/samples/ref/cr_01.jpg",
    titleVi: "Chổi rồng #1 (minh họa)",
    titleEn: "Witches' broom #1 (temp)",
    captionVi: "Triệu chứng chổi rồng do phytoplasma trên Parthenium.",
    captionEn: "Phytoplasma witches' broom cluster on Parthenium.",
    credit: "Amityadav8 · CC BY-SA 4.0",
    isCrossSpeciesPlaceholder: true,
  },
  {
    id: "ref_cr_02",
    split: "ref",
    expectedClass: "choi_rong",
    src: "/samples/ref/cr_02.jpg",
    titleVi: "Chổi rồng #2 (minh họa)",
    titleEn: "Witches' broom #2 (temp)",
    captionVi: "Chồi non vàng xanh mọc chụm dạng chổi (Ash Yellows).",
    captionEn: "Clustered yellowing shoots (Ash Yellows witches'-broom).",
    credit: "William Jacobi, CSU · CC BY 3.0 us",
    isCrossSpeciesPlaceholder: true,
  },
  {
    id: "ref_cr_03",
    split: "ref",
    expectedClass: "choi_rong",
    src: "/samples/ref/cr_03.jpg",
    titleVi: "Chổi rồng #3 (minh họa)",
    titleEn: "Witches' broom #3 (temp)",
    captionVi: "Chồi mọc dày bất thường do phytoplasma trên cây táo.",
    captionEn: "Dense abnormal shoot proliferation on apple tree.",
    credit: "Wikimedia Commons · Hexenbesen-Apfel",
    isCrossSpeciesPlaceholder: true,
  },
  {
    id: "ref_cr_04",
    split: "ref",
    expectedClass: "choi_rong",
    src: "/samples/ref/cr_04.jpg",
    titleVi: "Chổi rồng #4 (minh họa)",
    titleEn: "Witches' broom #4 (temp)",
    captionVi: "Bụi chồi xoăn nhỏ tụ thành chùm dày trên tre.",
    captionEn: "Tightly clustered miniature shoots on bamboo.",
    credit: "Wikimedia Commons · Bamboo Phytoplasma",
    isCrossSpeciesPlaceholder: true,
  },
  {
    id: "ref_cr_05",
    split: "ref",
    expectedClass: "choi_rong",
    src: "/samples/ref/cr_05.jpg",
    titleVi: "Chổi rồng #5 (minh họa)",
    titleEn: "Witches' broom #5 (temp)",
    captionVi: "Đầu chồi ngắn lại, biến dạng tụ chùm trên cây ô liu.",
    captionEn: "Shortened clustered broom shoots on olive branch.",
    credit: "Wikimedia Commons · Rare witch's broom in olive tree",
    isCrossSpeciesPlaceholder: true,
  },

  // 5 ảnh thật cho lớp healthy (Dimocarpus longan)
  {
    id: "ref_he_01",
    split: "ref",
    expectedClass: "healthy",
    src: "/samples/ref/he_01.jpg",
    titleVi: "Lá khỏe #1",
    titleEn: "Healthy leaf #1",
    captionVi: "Tán lá nhãn xanh đều, phiến mở tự nhiên.",
    captionEn: "Even green longan canopy leaves.",
    credit: "Gihan Jayaweera · CC BY-SA 3.0",
  },
  {
    id: "ref_he_02",
    split: "ref",
    expectedClass: "healthy",
    src: "/samples/ref/he_02.jpg",
    titleVi: "Lá khỏe #2 (đọt non đỏ)",
    titleEn: "Healthy leaf #2 (new flush)",
    captionVi: "Lộc non nhãn đỏ hồng tự nhiên tại Periya.",
    captionEn: "Healthy reddish young longan flush at Periya.",
    credit: "Wikimedia Commons · Dimocarpus longan leaves at Periya",
  },
  {
    id: "ref_he_03",
    split: "ref",
    expectedClass: "healthy",
    src: "/samples/ref/he_03.jpg",
    titleVi: "Lá khỏe #3",
    titleEn: "Healthy leaf #3",
    captionVi: "Cành lá nhãn trưởng thành thuôn dài, gân rõ.",
    captionEn: "Mature elongated longan leaves with clear veins.",
    credit: "Wikimedia Commons · Longan Tree leaves",
  },
  {
    id: "ref_he_04",
    split: "ref",
    expectedClass: "healthy",
    src: "/samples/ref/he_04.jpg",
    titleVi: "Lá khỏe #4 (ngược nắng)",
    titleEn: "Healthy leaf #4 (sunlit)",
    captionVi: "Lá nhãn khỏe dưới ánh sáng ngoài vườn.",
    captionEn: "Sunlit healthy longan foliage outdoors.",
    credit: "Forest & Kim Starr · CC BY 3.0 us",
  },
  {
    id: "ref_he_05",
    split: "ref",
    expectedClass: "healthy",
    src: "/samples/ref/he_05.jpg",
    titleVi: "Lá khỏe #5 (cận cảnh)",
    titleEn: "Healthy leaf #5 (close-up)",
    captionVi: "Lá non và cuống nhãn bình thường, không xoăn chụm.",
    captionEn: "Normal young shoots and stems without clustering.",
    credit: "Forest & Kim Starr · CC BY 3.0 us",
  },

  // 5 ảnh thật cho lớp khong_phai_la_nhan
  {
    id: "ref_nl_01",
    split: "ref",
    expectedClass: "khong_phai_la_nhan",
    src: "/samples/ref/nl_01.jpg",
    titleVi: "Không phải lá #1 (chùm quả)",
    titleEn: "Not leaf #1 (fruit cluster)",
    captionVi: "Chùm quả nhãn tươi trên cây.",
    captionEn: "Fresh longan fruit cluster on branch.",
    credit: "Dinkum · CC0",
  },
  {
    id: "ref_nl_02",
    split: "ref",
    expectedClass: "khong_phai_la_nhan",
    src: "/samples/ref/nl_02.jpg",
    titleVi: "Không phải lá #2 (quả bóc vỏ)",
    titleEn: "Not leaf #2 (peeled fruit)",
    captionVi: "Cơm quả nhãn trắng trong và vỏ quả trên tay.",
    captionEn: "Peeled longan flesh and fruit cluster in hand.",
    credit: "Zenyrgarden · CC BY-SA 4.0",
  },
  {
    id: "ref_nl_03",
    split: "ref",
    expectedClass: "khong_phai_la_nhan",
    src: "/samples/ref/nl_03.jpg",
    titleVi: "Không phải lá #3 (quả rời)",
    titleEn: "Not leaf #3 (whole fruits)",
    captionVi: "Nhiều quả nhãn tròn trên nền sáng.",
    captionEn: "Whole longan fruits on light background.",
    credit: "Dinkun Chen · CC BY-SA 4.0",
  },
  {
    id: "ref_nl_04",
    split: "ref",
    expectedClass: "khong_phai_la_nhan",
    src: "/samples/ref/nl_04.jpg",
    titleVi: "Không phải lá #4 (hạt nhãn)",
    titleEn: "Not leaf #4 (seeds)",
    captionVi: "Hạt nhãn nâu bóng trên nền vải tối.",
    captionEn: "Glossy dark longan seeds on dark cloth.",
    credit: "Yercaud-elango · CC BY-SA 4.0",
  },
  {
    id: "ref_nl_05",
    split: "ref",
    expectedClass: "khong_phai_la_nhan",
    src: "/samples/ref/nl_05.jpg",
    titleVi: "Không phải lá #5 (thân cây)",
    titleEn: "Not leaf #5 (trunk bark)",
    captionVi: "Gốc và vỏ thân cây nhãn xám nâu.",
    captionEn: "Lower trunk and bark of a longan tree.",
    credit: "Wikimedia Commons · Longan Tree lower trunk",
  },
];

// 3 ảnh thử nghiệm hoàn toàn tách biệt khỏi 15 ảnh mẫu phía trên
export const TEST_SAMPLES: TestDatasetImage[] = [
  {
    id: "test_01_choi_rong",
    split: "test",
    expectedClass: "choi_rong",
    src: "/samples/test/test_01_choi_rong.jpg",
    titleVi: "Ảnh thử 1 · Chổi rồng (thông)",
    titleEn: "Test 1 · Witches' broom (pine)",
    captionVi:
      "Ảnh ngoài tập 15 mẫu: chổi rồng trên cây thông (Candidatus Phytoplasma pini).",
    captionEn:
      "Held-out image: witches' broom on pine (Candidatus Phytoplasma pini).",
    credit: "jacilluch · CC BY-SA 2.0",
    isCrossSpeciesPlaceholder: true,
    baseline: {
      label: "khong_phai_la_nhan",
      confidence: 0.94,
      status: "not_leaf",
      latencyMs: 6710,
      observationsVi: [
        "Ảnh chụp cây lá kim (giống cây thông) với vỏ thân bong tróc thành mảng màu nâu đỏ, không phải thân cây nhãn.",
        "Lá dạng kim mọc chụm thành bụi dày bất thường trên cành (dạng chổi rồng trên cây lá kim).",
        "Không thấy phiến lá kép lông chim hay đặc điểm hình thái của cây nhãn (Dimocarpus longan).",
      ],
      observationsEn: [
        "Shows a conifer (pine-like) tree with reddish-brown flaky bark, not a longan tree.",
        "Needles cluster densely into an abnormal broom-like tuft on the branch.",
        "No pinnate leaf blades or longan morphology are visible.",
      ],
    },
  },
  {
    id: "test_02_healthy",
    split: "test",
    expectedClass: "healthy",
    src: "/samples/test/test_02_healthy.jpg",
    titleVi: "Ảnh thử 2 · Lá nhãn khỏe",
    titleEn: "Test 2 · Healthy longan leaf",
    captionVi:
      "Ảnh ngoài tập 15 mẫu: cành lá nhãn khỏe mạnh ở vườn ươm (Starr 070906-8565).",
    captionEn:
      "Held-out image: healthy longan leaves at nursery (Starr 070906-8565).",
    credit: "Forest & Kim Starr · CC BY 3.0 us",
    baseline: {
      label: "healthy",
      confidence: 0.94,
      status: "ok",
      latencyMs: 24147,
      observationsVi: [
        "Phiến lá nhãn xanh đều, thuôn dài bình thường và có độ bóng tự nhiên.",
        "Gân chính và gân phụ nổi rõ, không có biểu hiện biến dạng hay nhăn nheo.",
        "Các lá phân bố thưa hợp lý trên cành, không có hiện tượng chồi non xoăn hay tụ chụm kiểu chổi rồng.",
      ],
      observationsEn: [
        "Uniform green, elongated leaf blades with natural sheen.",
        "Midribs and veins are clearly defined with no distortion or wrinkling.",
        "Leaves are spaced normally without curled or broom-like clustering.",
      ],
    },
  },
  {
    id: "test_03_not_leaf",
    split: "test",
    expectedClass: "khong_phai_la_nhan",
    src: "/samples/test/test_03_not_leaf.jpg",
    titleVi: "Ảnh thử 3 · Quả nhãn cận cảnh",
    titleEn: "Test 3 · Longan fruit macro",
    captionVi:
      "Ảnh ngoài tập 15 mẫu: chụp cận quả nhãn đơn lẻ trên nền sáng.",
    captionEn: "Held-out image: close-up of a single longan fruit.",
    credit: "Dinkun Chen · CC BY-SA 4.0",
    baseline: {
      label: "khong_phai_la_nhan",
      confidence: 0.99,
      status: "not_leaf",
      latencyMs: 6699,
      observationsVi: [
        "Ảnh chụp cận cảnh quả nhãn có vỏ màu nâu vàng đặc trưng.",
        "Không có hình ảnh lá nhãn hay chồi non trong khung hình.",
        "Ảnh rõ nét, nền trắng sáng nên nhận diện rất dễ dàng.",
      ],
      observationsEn: [
        "Close-up of a longan fruit with characteristic brownish-tan shell.",
        "No longan leaves or young shoots appear in the frame.",
        "Sharp focus on a bright background makes rejection straightforward.",
      ],
    },
  },
];
