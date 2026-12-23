import fs from "node:fs";
import path from "node:path";

const OUTPUT_DIR = path.resolve("public/data/faq_10000");

function stripDiacritics(input) {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

function makeKeywords(parts) {
  const stop = new Set([
    "cua", "cho", "voi", "khi", "trong", "nhu", "the", "nao", "la", "co",
    "khong", "va", "hay", "mot", "cac", "nhung", "de", "tai", "sao", "thi",
    "bi", "can", "nen", "duoc", "o", "ra", "ma", "tu", "den", "sau", "truoc",
    "ban", "toi", "minh", "nay", "kia", "rat", "lam", "viec",
    "for", "the", "and", "with", "when", "how", "what", "are", "should",
    "from", "that", "this", "can", "into", "about", "does", "will", "longan",
    "you", "your",
  ]);
  const bag = new Set();
  for (const raw of parts) {
    const clean = stripDiacritics(String(raw)).replace(/[^a-z0-9\s]/g, " ");
    for (const token of clean.split(/\s+/)) {
      if (token.length >= 2 && !stop.has(token)) {
        bag.add(token);
      }
    }
  }
  return Array.from(bag).slice(0, 14);
}

// 10 categories × 10 dimsA × 10 dimsB × 10 dimsC = 10,000 unique bilingual Q&As.
const CATEGORIES = [
  {
    id: "nhan_dien",
    labelVi: "Nhận diện chổi rồng",
    labelEn: "Spotting symptoms",
    dimsA: [
      { vi: "lá non bị xoăn và nhăn nheo", en: "young leaves curling and wrinkling", tipVi: "quan sát xem phiến lá non có nhỏ hẹp và dày lên khác thường không", tipEn: "check whether young blades are unusually narrow and thickened" },
      { vi: "chồi non tụ thành chùm dày như bó chổi", en: "new shoots bunching tightly like a broom", tipVi: "kiểm tra nhiều đầu chồi gần nhau có cùng biến dạng dạng chùm không", tipEn: "check whether nearby shoot tips show the same tight bunching" },
      { vi: "lá non hẹp và ngắn hơn bình thường", en: "young leaves growing narrower and shorter than normal", tipVi: "so sánh trực tiếp với một lá nhãn khỏe cùng tuổi ngay bên cạnh", tipEn: "compare directly with a healthy leaf of the same age nearby" },
      { vi: "màu lá non chuyển vàng xanh nhạt loang lổ", en: "young foliage turning uneven pale yellow-green", tipVi: "xem kỹ xem màu nhạt có đi kèm chồi xoăn hay chỉ xuất hiện đều trên cả cây", tipEn: "note whether paling happens together with curling shoots or evenly across the canopy" },
      { vi: "đọt non chững lại không vươn dài", en: "new shoots stalling and failing to elongate", tipVi: "đánh dấu một chồi bằng dây vải mềm để theo dõi sau 7–10 ngày", tipEn: "tag one shoot with soft cloth tape and recheck after 7–10 days" },
      { vi: "cuống hoa hoặc chùm đọt biến dạng xoắn", en: "flower stalks or shoot clusters twisting out of shape", tipVi: "chụp riêng cận cảnh phần biến dạng dưới ánh sáng tự nhiên", tipEn: "take a clear close-up of the distorted tip in natural daylight" },
      { vi: "mép lá cong lên và gợn sóng nhẹ", en: "leaf margins curling upward with wavy edges", tipVi: "lật mặt dưới lá kiểm tra xem có côn trùng hay mạng tơ nhỏ không", tipEn: "inspect the underside for tiny pests or webbing" },
      { vi: "nhiều chồi phụ mọc chen ở cùng một mắt lá", en: "multiple side shoots crowding from one node", tipVi: "chú ý mật độ chồi dày bất thường so với các cành còn lại", tipEn: "note unusually dense shoot crowding compared with other branches" },
      { vi: "lá non dễ giòn rụng khi chạm nhẹ", en: "young leaves turning brittle and dropping easily", tipVi: "kiểm tra cả những chồi bên cạnh và vùng rễ xem cây có bị úng hay khô không", tipEn: "check neighboring shoots and soil moisture for stress as well" },
      { vi: "vết bất thường trên lá dễ nhầm với sâu ăn lá", en: "leaf damage that looks similar to chewing pests", tipVi: "sâu ăn thường để lại vết rách hoặc khuyết mép, còn nghi chổi rồng thường làm chồi xoăn tụ chùm", tipEn: "chewing pests leave missing edges or holes, whereas witches' broom usually bunches and curls shoots" },
    ],
    dimsB: [
      { vi: "trên cây nhãn con mới trồng", en: "on newly planted young trees" },
      { vi: "trong đợt ra đọt non", en: "during a fresh leaf flush" },
      { vi: "trước giai đoạn làm bông", en: "ahead of flowering induction" },
      { vi: "khi cây đang mang hoa và đậu trái", en: "during flowering and fruit set" },
      { vi: "lúc cây đang nuôi trái lớn", en: "while the tree is sizing fruit" },
      { vi: "giai đoạn phục hồi sau thu hoạch", en: "during post-harvest recovery" },
      { vi: "ở phía đầu cành đón nhiều nắng", en: "on sunlit outer branch tips" },
      { vi: "ở các cành khuất bóng bên trong tán", en: "on shaded inner canopy branches" },
      { vi: "trên các chồi vượt mọc thấp quanh thân", en: "on low water sprouts near the trunk" },
      { vi: "trên nhánh nhãn mới ghép gần đây", en: "on a recently grafted branch" },
    ],
    dimsC: [
      {
        qVi: (a, b) => `Thấy ${a} ${b} thì có phải dấu hiệu sớm của bệnh chổi rồng không?`,
        qEn: (a, b) => `Could ${a} ${b} be an early sign of witches' broom?`,
        aVi: (a, b) => `Hiện tượng ${a.vi} ${b.vi} là dấu hiệu bạn nên theo dõi kỹ, nhưng chưa thể khẳng định ngay chỉ qua mắt thường. Tôi gợi ý bạn ${a.tipVi}, chụp 1 ảnh cận cảnh và 1 ảnh cả chùm chồi để sàng lọc trên Nhãn Xanh; nếu lặp lại ở nhiều đầu cành thì hãy báo cán bộ khuyến nông kiểm tra trực tiếp.`,
        aEn: (a, b) => `Seeing ${a.en} ${b.en} warrants close observation as a possible early sign, though visual checks alone cannot confirm witches' broom. I suggest you ${a.tipEn}, take one close-up and one cluster photo in Nhãn Xanh, and ask a local extension officer to inspect if it repeats across multiple tips.`,
      },
      {
        qVi: (a, b) => `Làm sao phân biệt ${a} ${b} do chổi rồng với do thiếu chất hoặc thời tiết?`,
        qEn: (a, b) => `How can I tell ${a} ${b} apart from nutrient stress or weather issues?`,
        aVi: (a, b) => `Thiếu chất hay sốc thời tiết thường ảnh hưởng khá đều trên nhiều cành hoặc cả tán, trong khi nghi chổi rồng hay tụ lại thành từng chùm chồi xoăn rõ rệt. Bạn hãy ${a.tipVi} rồi đối chiếu thêm 4 câu hỏi xác nhận trong ứng dụng trước khi quyết định xử lý.`,
        aEn: (a, b) => `Nutrient or weather stress tends to affect much of the canopy evenly, whereas suspected witches' broom often clusters on specific distorted shoot tips. Please ${a.tipEn} and answer the 4 quick confirmation questions inside the app before deciding on any action.`,
      },
      {
        qVi: (a, b) => `Nếu gặp ${a} ${b} thì tôi có nên chụp gửi vào Nhãn Xanh kiểm tra ngay không?`,
        qEn: (a, b) => `Should I upload a photo of ${a} ${b} to Nhãn Xanh right away?`,
        aVi: (a, b) => `Tôi khuyến nghị bạn chụp ngay để lưu mốc theo dõi ban đầu. Hãy đứng xuôi nắng, giữ máy chắc tay để lấy rõ phần ${a.vi} và ${a.tipVi}. Kết quả ứng dụng là sàng lọc sớm để bạn dễ trao đổi rõ ràng hơn với cán bộ khuyến nông.`,
        aEn: (a, b) => `Yes, taking a photo now gives you a baseline record. Stand with sunlight behind you so ${a.en} stays sharp, and ${a.tipEn}. App results are initial screening only and help you share clearer evidence with extension staff.`,
      },
      {
        qVi: (a, b) => `Tình trạng ${a} ${b} mới xuất hiện trên 1 cành thì có đáng lo không?`,
        qEn: (a, b) => `If ${a} ${b} appears on just one branch, how concerned should I be?`,
        aVi: (a, b) => `Mới ở một cành thì bạn chưa cần hoảng, nhưng cũng không nên bỏ qua. Bạn hãy đánh dấu cành đó, ${a.tipVi} và kiểm tra thêm các cành lân cận cũng như cây kế bên trong vòng 7–14 ngày. Bạn đừng tự ý phun thuốc hóa học theo truyền miệng nhé.`,
        aEn: (a, b) => `A single affected branch is not a reason to panic, but it should not be ignored. Mark the branch, ${a.tipEn}, and inspect neighboring branches and trees over the next 7–14 days. Avoid applying unverified chemical doses.`,
      },
      {
        qVi: (a, b) => `Khi thấy ${a} ${b}, tôi cần kiểm tra thêm bộ phận nào của cây nhãn?`,
        qEn: (a, b) => `When noticing ${a} ${b}, which other parts of the longan tree should I inspect?`,
        aVi: (a, b) => `Ngoài chỗ ${a.vi}, bạn hãy xem thêm mặt dưới lá non, các chồi nách xung quanh, đỉnh tán phía đón gió và các cây giống vừa mới trồng gần đó. Kết hợp thêm việc ${a.tipVi} sẽ giúp bạn mô tả chính xác hơn khi hỏi cán bộ kỹ thuật.`,
        aEn: (a, b) => `Beyond ${a.en}, check the undersides of young leaves, nearby axillary buds, wind-facing canopy tips, and any recently planted saplings nearby. Also ${a.tipEn} so you can brief an agricultural officer clearly.`,
      },
      {
        qVi: (a, b) => `Nếu ${a} ${b} chỉ hiện rõ vào buổi sáng sớm thì có bình thường không?`,
        qEn: (a, b) => `If ${a} ${b} is only noticeable in the early morning, is that normal?`,
        aVi: (a, b) => `Sương ẩm hay ánh sáng yếu buổi sáng đôi khi làm lá non trông cụp hoặc đổi sắc nhẹ. Tôi gợi ý bạn kiểm tra lại khi trời ráo nắng và ${a.tipVi}. Nếu sang trưa chiều chồi vẫn xoăn dày và không giãn phẳng thì bạn nên chụp ảnh theo dõi thêm.`,
        aEn: (a, b) => `Morning dew and dim light can briefly make young leaves look droopy or pale. I recommend rechecking in dry daylight and trying to ${a.tipEn}. If shoots remain tightly curled later in the day, take a photo to track closely.`,
      },
      {
        qVi: (a, b) => `Khi ghi chép về ${a} ${b} để gửi khuyến nông, tôi nên ghi những chi tiết gì?`,
        qEn: (a, b) => `What notes should I record about ${a} ${b} for an extension officer?`,
        aVi: (a, b) => `Bạn nên ghi ngắn gọn: ngày phát hiện, giống nhãn, tuổi cây, số cành bị giống nhau và hướng cây nằm trong vườn. Kèm theo việc ${a.tipVi} cùng 2 ảnh rõ nét sẽ giúp cán bộ khuyến nông đánh giá nhanh hơn.`,
        aEn: (a, b) => `Jot down the date first noticed, variety, tree age, number of affected branches, and tree position in the orchard. Pairing those notes with trying to ${a.tipEn} and two sharp photos helps extension staff review faster.`,
      },
      {
        qVi: (a, b) => `Có thể dùng một bức ảnh ${a} ${b} để kết luận chắc chắn bệnh chổi rồng không?`,
        qEn: (a, b) => `Can a single photo of ${a} ${b} definitely confirm witches' broom?`,
        aVi: (a, b) => `Không thể kết luận chắc chắn chỉ từ một tấm ảnh. Ứng dụng và tôi chỉ hỗ trợ bạn sàng lọc sớm; trước khi cắt tỉa mạnh hay xử lý, bạn hãy ${a.tipVi} và nhờ cán bộ khuyến nông kiểm tra trực tiếp ngoài vườn.`,
        aEn: (a, b) => `No single photo can confirm witches' broom with certainty. The app only supports early screening; before heavy pruning or treatment, please ${a.tipEn} and ask a local extension officer to inspect the tree in person.`,
      },
      {
        qVi: (a, b) => `Bao lâu tôi nên quay lại xem chỗ ${a} ${b} sau lần phát hiện đầu tiên?`,
        qEn: (a, b) => `How soon should I recheck ${a} ${b} after first spotting it?`,
        aVi: (a, b) => `Tôi gợi ý bạn xem lại sau 5–7 ngày và chụp lặp lại đúng góc đó sau 14 ngày. Bạn cũng nên ${a.tipVi} để dễ nhận ra chồi mới có tiếp tục biến dạng hay đã bình thường trở lại.`,
        aEn: (a, b) => `I suggest rechecking after 5–7 days and retaking the same photo angle after 14 days. You should also ${a.tipEn} so you can tell whether new shoots keep deforming or recover normally.`,
      },
      {
        qVi: (a, b) => `Nếu cây bên cạnh chưa có biểu hiện ${a} ${b}, tôi có cần xem kỹ không?`,
        qEn: (a, b) => `If neighboring trees do not show ${a} ${b} yet, should I still inspect them?`,
        aVi: (a, b) => `Có, bạn vẫn nên rà soát nhẹ các cây kề bên, nhất là cây đứng cuối hướng gió. Việc ${a.tipVi} sớm trên cả hàng cây giúp bạn khoanh vùng kịp thời nếu có thêm chồi mới bất thường.`,
        aEn: (a, b) => `Yes, do a quick walk around neighboring trees, especially those downwind. Taking time to ${a.tipEn} across the row helps catch any newly affected shoots early.`,
      },
    ],
  },
  {
    id: "nguyen_nhan_lay_lan",
    labelVi: "Nguyên nhân & lây lan",
    labelEn: "Causes & spread",
    dimsA: [
      { vi: "cây giống mới mua về chưa rõ nguồn", en: "unverified newly purchased saplings" },
      { vi: "kéo và dao cắt tỉa dùng chung nhiều cây", en: "shared pruning shears and knives" },
      { vi: "nhện nhỏ và nhện lông nhung trên chồi non", en: "tiny eriophyid mites on young shoots" },
      { vi: "mắt ghép hoặc chồi ghép không rõ lịch sử", en: "untraceable scions or grafting buds" },
      { vi: "vườn hàng xóm sát bên có cây nghi bệnh", en: "suspected infected trees in a neighboring orchard" },
      { vi: "gió mạnh và mưa giông thổi qua tán", en: "strong winds and rainstorms across canopies" },
      { vi: "côn trùng chích hút di chuyển giữa các cành", en: "piercing-sucking insects moving between shoots" },
      { vi: "cành cắt nghi bệnh để sót dưới gốc", en: "suspect pruned twigs left beneath trees" },
      { vi: "nước tưới phun mạnh từ tán cây này sang cây khác", en: "overhead splashing irrigation between trees" },
      { vi: "cây già yếu ít được tỉa thông thoáng", en: "older weakened trees with dense unpruned canopies" },
    ],
    dimsB: [
      { vi: "ở vườn mới trồng", en: "in a newly established orchard" },
      { vi: "ở vườn nhãn tơ đang phát triển mạnh", en: "in a vigorous young orchard" },
      { vi: "ở vườn kinh doanh 5 đến 10 năm tuổi", en: "in a mature 5–10 year orchard" },
      { vi: "ở vườn nhãn lâu năm tán dày", en: "in an older dense-canopy orchard" },
      { vi: "trên vài cây nhãn trồng lẻ quanh nhà", en: "on a few backyard longan trees" },
      { vi: "ở vườn xen canh với cây ăn trái khác", en: "in an intercropped orchard" },
      { vi: "ở hàng cây dọc bờ mương thoát nước", en: "along an irrigation or drainage ditch" },
      { vi: "ở khu vực đầu hướng gió thổi vào vườn", en: "on the windward edge of the orchard" },
      { vi: "sau đợt tỉa cành và tạo tán đồng loạt", en: "shortly after heavy orchard pruning" },
      { vi: "trong mùa cao điểm ra đọt non toàn vườn", en: "during a peak orchard-wide leaf flush" },
    ],
    dimsC: [
      {
        qVi: (a, b) => `Liệu ${a} ${b} có làm bệnh chổi rồng lây lan nhanh không?`,
        qEn: (a, b) => `Can ${a} ${b} speed up the spread of witches' broom?`,
        aVi: (a, b) => `Trong thực tế canh tác, ${a.vi} là yếu tố nguy cơ bạn nên lưu ý ${b.vi}. Dù tốc độ lây phụ thuộc thời tiết và độ dày tán, tôi khuyến nghị bạn chủ động vệ sinh dụng cụ, soi chồi non đều đặn và báo cán bộ khuyến nông khi thấy nhiều chồi cùng biến dạng.`,
        aEn: (a, b) => `In orchard management, ${a.en} is a recognized risk factor ${b.en}. Actual spread speed depends on weather and canopy density, so I recommend keeping tools clean, checking young flushes regularly, and consulting extension staff if multiple shoots deform together.`,
      },
      {
        qVi: (a, b) => `Làm sao giảm rủi ro từ ${a} ${b}?`,
        qEn: (a, b) => `How can I lower the risk linked to ${a} ${b}?`,
        aVi: (a, b) => `Để giảm nguy cơ từ ${a.vi} ${b.vi}, bạn hãy giữ tán vườn thông thoáng, đánh dấu riêng cây nghi ngờ bằng dây màu, không mang cành cắt qua vùng cây khỏe và ghi lại ngày kiểm tra. Khi nghi ngờ rõ, bạn hãy nhờ cán bộ chuyên môn hướng dẫn an toàn.`,
        aEn: (a, b) => `To reduce risk from ${a.en} ${b.en}, maintain airy canopies, mark suspect trees with colored tape, avoid moving pruned material through healthy blocks, and keep simple inspection dates. Ask local experts for safe follow-up steps if symptoms persist.`,
      },
      {
        qVi: (a, b) => `Dấu hiệu nào cho thấy ${a} ${b} đang làm vấn đề lan sang cây bên cạnh?`,
        qEn: (a, b) => `What signs show ${a} ${b} may be spreading the issue to nearby trees?`,
        aVi: (a, b) => `Nếu các cây gần nhau hoặc dọc hướng gió lần lượt xuất hiện đọt non nhỏ, xoăn và tụ chùm giống nhau, bạn nên cảnh giác với rủi ro liên quan tới ${a.vi}. Hãy chụp ảnh từng cây và đánh số thứ tự để cán bộ khuyến nông dễ đối chiếu.`,
        aEn: (a, b) => `If adjacent or downwind trees begin showing the same small, curled, bunched young shoots, take that seriously—especially with ${a.en}. Photograph and number each affected tree so an extension officer can compare them easily.`,
      },
      {
        qVi: (a, b) => `Tại sao ${a} ${b} lại dễ bị bỏ sót khi phòng bệnh?`,
        qEn: (a, b) => `Why is ${a} ${b} often overlooked during orchard prevention?`,
        aVi: (a, b) => `Vì ${a.vi} thường chưa gây triệu chứng rõ ngay trong ngày đầu nên rất dễ bị xem nhẹ ${b.vi}. Khi bạn giữ thói quen thăm vườn ngắn mỗi tuần và soi kỹ mặt dưới lá non, rủi ro sẽ được phát hiện sớm hơn nhiều.`,
        aEn: (a, b) => `Because ${a.en} rarely produces obvious symptoms on day one, it is easy to miss ${b.en}. A brief weekly walk checking young shoots and leaf undersides helps catch problems far earlier.`,
      },
      {
        qVi: (a, b) => `Khi đã nghi có nguy cơ từ ${a} ${b}, thời điểm nào cần theo dõi sát nhất?`,
        qEn: (a, b) => `With risk from ${a} ${b}, when is monitoring most critical?`,
        aVi: (a, b) => `Giai đoạn nhạy cảm nhất là khi cây vừa nhú cơi đọt non, sau các đợt mưa ẩm kéo dài hoặc ngay sau khi cắt tỉa tạo tán. Lúc đó bạn nên soi kỹ các đầu chồi và lưu ảnh để so sánh tiến triển.`,
        aEn: (a, b) => `The most sensitive periods are right as new leaf flushes emerge, after prolonged damp weather, and shortly after pruning. Inspect shoot tips carefully and save photos to compare changes week by week.`,
      },
      {
        qVi: (a, b) => `Nếu phát hiện ${a} ${b}, tôi có nên khoanh vùng lối đi kiểm tra không?`,
        qEn: (a, b) => `If I spot ${a} ${b}, should I adjust the route I walk through the orchard?`,
        aVi: (a, b) => `Có, đây là thói quen rất hữu ích. Tôi gợi ý bạn đi thăm và chăm sóc khu cây khỏe trước, còn khu vực nghi ngờ có rủi ro từ ${a.vi} để sau cùng để giảm vô tình mang mầm bệnh hay nhện bám theo tay áo, dụng cụ.`,
        aEn: (a, b) => `Yes, that is a very practical habit. Visit and care for healthy rows first, and leave areas linked to ${a.en} for last to reduce accidentally carrying pests or sap on clothing and tools.`,
      },
      {
        qVi: (a, b) => `Nước mưa hoặc độ ẩm có tác động thế nào khi vườn gặp ${a} ${b}?`,
        qEn: (a, b) => `How do rain and humidity interact with ${a} ${b}?`,
        aVi: (a, b) => `Ẩm độ cao khiến tán lá lâu khô và tạo điều kiện cho nhiều yếu tố sâu bệnh khác cộng hưởng. Dù ${a.vi} không chỉ do thời tiết, bạn vẫn nên tỉa thông thoáng và hạn chế thao tác cắt tỉa khi lá còn ướt đẫm.`,
        aEn: (a, b) => `High humidity keeps canopies damp and encourages other stresses to overlap. Even though ${a.en} is not caused by weather alone, keep canopies airy and avoid pruning wet foliage.`,
      },
      {
        qVi: (a, b) => `Tôi cần kiểm tra gì trước tiên nếu nghi ${a} ${b} là nguyên nhân chính?`,
        qEn: (a, b) => `What should I verify first if I suspect ${a} ${b} is the main driver?`,
        aVi: (a, b) => `Bạn hãy lập một bản đồ đơn giản các cây có triệu chứng, kiểm tra nguồn gốc giống/dụng cụ dùng gần đây và soi mặt dưới lá non bằng kính lúp nếu có. Sau đó trao đổi cùng cán bộ khuyến nông để có nhận định chính xác.`,
        aEn: (a, b) => `Sketch a simple map of affected trees, review recent sapling or tool history, and check leaf undersides carefully. Share those findings with an extension officer for an accurate assessment.`,
      },
      {
        qVi: (a, b) => `Khi trao đổi với hàng xóm về rủi ro ${a} ${b}, tôi nên nói thế nào cho dễ hợp tác?`,
        qEn: (a, b) => `How can I politely discuss risks like ${a} ${b} with neighboring growers?`,
        aVi: (a, b) => `Bạn có thể chia sẻ nhẹ nhàng ảnh chụp thực tế và cùng hẹn kiểm tra hàng rào giáp ranh theo tinh thần phòng chung cho cả hai vườn. Cách trao đổi cởi mở giúp mọi người chủ động hơn mà không gây căng thẳng.`,
        aEn: (a, b) => `Share clear photos calmly and suggest checking the border rows together to protect both orchards. A friendly, cooperative tone encourages early action without blame.`,
      },
      {
        qVi: (a, b) => `Tôi có nên tự dùng thuốc hóa học để phòng ${a} ${b} không?`,
        qEn: (a, b) => `Should I spray chemical products on my own to prevent ${a} ${b}?`,
        aVi: (a, b) => `Không nên bạn nhé. Tôi luôn khuyến nghị ưu tiên vệ sinh vườn, chọn giống sạch và theo dõi sớm; nếu cần biện pháp bảo vệ thực vật, bạn hãy hỏi cán bộ khuyến nông địa phương thay vì tự mua thuốc theo lời đồn.`,
        aEn: (a, b) => `No, avoid preventive chemical spraying on your own. I always recommend sanitation, clean planting material, and early scouting first; ask a local extension officer before applying any plant protection product.`,
      },
    ],
  },
  {
    id: "xu_ly_ban_dau",
    labelVi: "Xử lý ban đầu",
    labelEn: "First response",
    dimsA: [
      { vi: "mới phát hiện một chùm chồi nghi bệnh", en: "spotting a single suspect shoot cluster" },
      { vi: "nhiều đầu cành cùng xoăn tụ chùm", en: "multiple branch tips curling into clusters" },
      { vi: "vừa cắt bỏ xong vài nhánh nghi ngờ", en: "just finishing pruning a few suspect twigs" },
      { vi: "cây nghi bệnh nằm ngay đầu lối vào vườn", en: "a suspect tree right at the orchard entrance" },
      { vi: "cây nghi bệnh sát hàng rào nhà hàng xóm", en: "a suspect tree along a neighbor's fence" },
      { vi: "cành cắt ra nằm gần mương nước tưới", en: "pruned branches near an irrigation canal" },
      { vi: "đang phân vân có nên đốn hạ cây ngay không", en: "unsure whether to cut down the whole tree" },
      { vi: "thấy lá non rụng nhiều quanh gốc cây nghi bệnh", en: "lots of young leaves dropping under a suspect tree" },
      { vi: "triệu chứng xuất hiện ngay trên chồi ghép mới", en: "symptoms showing on a newly grafted shoot" },
      { vi: "cây đứng cạnh cây nghi bệnh cũng bắt đầu khác lạ", en: "a neighboring tree starting to look unusual too" },
    ],
    dimsB: [
      { vi: "khi cây vừa nhú đọt non", en: "as new shoots just emerge" },
      { vi: "ngay trước đợt xử lý ra hoa", en: "just before flower induction" },
      { vi: "trong lúc cây đang mang hoa", en: "while the tree is blooming" },
      { vi: "trong lúc cây đang mang trái", en: "while the tree is carrying fruit" },
      { vi: "ngay sau khi thu hoạch xong", en: "right after harvest" },
      { vi: "khi bắt đầu bước vào mùa mưa", en: "at the start of the rainy season" },
      { vi: "giữa đợt nắng nóng kéo dài", en: "during a prolonged hot dry spell" },
      { vi: "sau một cơn gió mạnh quét qua vườn", en: "after strong gusts swept through the orchard" },
      { vi: "ngay trước khi chuẩn bị bón phân đợt mới", en: "just before scheduled fertilization" },
      { vi: "khi bạn không ở vườn dài ngày mới quay lại", en: "after returning from several days away" },
    ],
    dimsC: [
      {
        qVi: (a, b) => `Khi ${a} ${b}, tôi nên làm bước nào trước cho an toàn?`,
        qEn: (a, b) => `When ${a} ${b}, what is the safest first step?`,
        aVi: (a, b) => `Bước đầu tiên tôi gợi ý bạn là đánh dấu cây bằng dây màu dễ nhìn, chụp ảnh rõ nét để lưu lại và tách riêng dụng cụ cắt tỉa. Vì triệu chứng dễ nhầm với sâu bệnh khác, bạn hãy hỏi ý kiến cán bộ khuyến nông trước khi cắt bỏ diện rộng hoặc dùng bất kỳ loại thuốc nào.`,
        aEn: (a, b) => `Start by tagging the tree with bright tape, taking clear photos for your record, and keeping pruning tools separate. Because symptoms can resemble other issues, consult a local agricultural officer before heavy pruning or applying any treatment.`,
      },
      {
        qVi: (a, b) => `Nên đánh dấu và ghi nhớ thế nào khi ${a} ${b}?`,
        qEn: (a, b) => `How should I tag and track the tree when ${a} ${b}?`,
        aVi: (a, b) => `Bạn có thể buộc dây vải mềm ở nhánh dễ thấy, ghi ngắn ngày phát hiện và số hàng/cột cây trên sổ tay hoặc điện thoại. Sau 7–14 ngày bạn chụp lại đúng góc đó để xem đọt mới có cải thiện hay tiếp tục xoăn.`,
        aEn: (a, b) => `Tie a soft colored ribbon on a visible limb and jot down the date and row/tree position on paper or your phone. Take a repeat photo from the same angle after 7–14 days to track whether new growth improves.`,
      },
      {
        qVi: (a, b) => `Sau khi thu gom cành lá nghi bệnh trong tình huống ${a} ${b}, xử lý sao cho sạch?`,
        qEn: (a, b) => `After gathering suspect twigs during ${a} ${b}, how should I dispose of them safely?`,
        aVi: (a, b) => `Bạn không nên vứt cành nghi bệnh xuống mương nước hay trộn thẳng vào đống phân ủ gần vườn nhãn. Hãy gom gọn vào bao kín, để riêng xa khu cây khỏe và làm theo hướng dẫn tiêu hủy an toàn của cán bộ bảo vệ thực vật địa phương.`,
        aEn: (a, b) => `Do not toss suspect twigs into irrigation canals or straight into compost near healthy longan trees. Bag them cleanly away from healthy blocks and follow disposal guidance from local plant protection staff.`,
      },
      {
        qVi: (a, b) => `Dụng cụ cắt tỉa cần vệ sinh ra sao khi ${a} ${b}?`,
        qEn: (a, b) => `How should pruning tools be cleaned when ${a} ${b}?`,
        aVi: (a, b) => `Bạn hãy rửa sạch nhựa và lá bám trên kéo/dao, lau khử khuẩn kỹ trước khi chuyển sang cắt cây khác và tốt nhất dùng riêng một bộ cho khu vực cây nghi ngờ. Thói quen nhỏ này giúp giảm lây lan chéo đáng kể.`,
        aEn: (a, b) => `Rinse sap and debris off shears or knives, sanitize them thoroughly before moving to another tree, and ideally dedicate a separate set for suspect areas. This simple habit cuts cross-contamination.`,
      },
      {
        qVi: (a, b) => `Trường hợp ${a} ${b} có cần gọi cán bộ khuyến nông đến xem sớm không?`,
        qEn: (a, b) => `In the case of ${a} ${b}, should I call an extension officer early?`,
        aVi: (a, b) => `Tôi rất khuyến nghị bạn báo sớm nếu biểu hiện lặp lại trên nhiều chồi hoặc đã lan sang cây kế bên. Gửi kèm ảnh rõ và ngày phát hiện giúp cán bộ khuyến nông đánh giá nhanh hơn và hướng dẫn đúng quy định địa phương.`,
        aEn: (a, b) => `Calling early is strongly recommended if symptoms repeat across shoots or spread to nearby trees. Sharing clear photos and first-seen dates helps extension officers assess faster and give locally approved advice.`,
      },
      {
        qVi: (a, b) => `Khi gặp ${a} ${b}, tôi có nên giữ riêng găng tay và bao đựng không?`,
        qEn: (a, b) => `During ${a} ${b}, should I keep gloves and collection bags separate?`,
        aVi: (a, b) => `Có, tách riêng găng tay, bao đựng và dụng cụ giúp bạn không vô tình mang lá vụn hay côn trùng nhỏ sang khu cây khỏe. Sau khi xong việc, bạn hãy giặt rửa sạch sẽ và phơi khô ở nơi riêng biệt.`,
        aEn: (a, b) => `Yes, keeping gloves, bags, and tools separate reduces accidentally transferring debris or tiny pests to healthy trees. Wash and dry gear thoroughly afterward.`,
      },
      {
        qVi: (a, b) => `Trong lúc chờ cán bộ xem tình huống ${a} ${b}, tôi nên chăm sóc cây đó ra sao?`,
        qEn: (a, b) => `While waiting for an inspection during ${a} ${b}, how should I tend that tree?`,
        aVi: (a, b) => `Bạn cứ giữ chế độ tưới nước ổn định vừa phải, tạm ngưng nhân giống hoặc lấy mắt ghép từ cây này và không tự ý bón thúc đạm quá tay. Chăm nhẹ nhàng và theo dõi sát sẽ giúp giữ nguyên hiện trạng để cán bộ dễ kiểm tra.`,
        aEn: (a, b) => `Keep watering moderate and steady, pause taking grafting material from the tree, and avoid heavy nitrogen pushing. Gentle care preserves clear symptoms for the inspector.`,
      },
      {
        qVi: (a, b) => `Nên chụp góc ảnh nào để lưu hồ sơ khi ${a} ${b}?`,
        qEn: (a, b) => `Which photo angles should I capture for the record when ${a} ${b}?`,
        aVi: (a, b) => `Bạn chụp giúp tôi tối thiểu 3 góc: 1 ảnh cận cảnh phần lá/chồi nghi ngờ nhất, 1 ảnh toàn nhánh so với lá khỏe gần đó và 1 ảnh vị trí cây trong hàng. Bộ ảnh gọn như vậy rất tiện gửi cán bộ kỹ thuật.`,
        aEn: (a, b) => `Aim for three angles: a close-up of the main suspect shoot, a branch view next to healthy leaves, and a wider view showing the tree in its row. That compact set is very helpful for technical staff.`,
      },
      {
        qVi: (a, b) => `Điều gì tuyệt đối nên tránh khi ${a} ${b}?`,
        qEn: (a, b) => `What should I definitely avoid when ${a} ${b}?`,
        aVi: (a, b) => `Bạn đừng vội chặt hạ cả cây khi chưa được xác nhận, không tự ý pha trộn thuốc theo kinh nghiệm truyền miệng và không chuyển cành vừa cắt sang vườn khác. Bình tĩnh kiểm tra đúng bước luôn tiết kiệm chi phí hơn.`,
        aEn: (a, b) => `Avoid removing the entire tree before confirmation, never mix unverified chemical recipes, and do not move cut branches into healthy plots. Calm step-by-step checks save both money and trees.`,
      },
      {
        qVi: (a, b) => `Bao lâu sau khi xử lý tạm tình huống ${a} ${b} thì cần kiểm tra lại?`,
        qEn: (a, b) => `How soon after initial action for ${a} ${b} should I inspect again?`,
        aVi: (a, b) => `Tôi gợi ý bạn xem lại sau 7 ngày để kiểm tra cây có ra chồi mới lạ không, và rà soát thêm các cây lân cận vào ngày thứ 14. Lưu lại mốc thời gian giúp bạn theo dõi rất rõ ràng.`,
        aEn: (a, b) => `I recommend inspecting again after 7 days for any new distorted shoots and checking neighboring trees at day 14. Recording those dates keeps tracking clear.`,
      },
    ],
  },
  {
    id: "phong_ngua_canh_tac",
    labelVi: "Phòng ngừa & quản lý",
    labelEn: "Prevention",
    dimsA: [
      { vi: "tỉa tán cho ánh sáng lọt đều vào bên trong", en: "thinning canopies for better light and airflow" },
      { vi: "chọn cây giống khỏe rõ nguồn gốc", en: "sourcing healthy certified saplings" },
      { vi: "vệ sinh vườn và dọn tàn dư sau vụ", en: "clearing orchard debris after harvest" },
      { vi: "thăm vườn định kỳ để soi đọt non", en: "walking the orchard regularly to check new flushes" },
      { vi: "ghi chép lại vị trí các cây từng nghi ngờ", en: "logging locations of previously suspect trees" },
      { vi: "làm gọn cỏ dại giữ thông thoáng quanh gốc", en: "managing weeds to keep tree bases airy" },
      { vi: "cách ly tạm thời cây giống mới trước khi trồng dặm", en: "holding new saplings separately before interplanting" },
      { vi: "loại bỏ cành khô gãy yếu trong tán", en: "removing dead or weak branches inside the canopy" },
      { vi: "giữ kéo dao cắt tỉa sạch sẽ riêng biệt", en: "keeping pruning tools clean and separated" },
      { vi: "trao đổi thông tin với các hộ trồng nhãn quanh vùng", en: "sharing sightings with neighboring growers" },
    ],
    dimsB: [
      { vi: "mỗi tuần một lần", en: "once every week" },
      { vi: "mỗi đợt cây ra cơi đọt mới", en: "during every fresh leaf flush" },
      { vi: "vào đầu mùa mưa", en: "at the beginning of the rainy season" },
      { vi: "vào giữa mùa nắng", en: "during the mid-dry season" },
      { vi: "ngay sau mỗi vụ thu hoạch", en: "right after each harvest" },
      { vi: "trước khi vào mùa làm bông", en: "before the flowering season" },
      { vi: "trước khi trồng dặm thêm cây mới", en: "before interplanting new saplings" },
      { vi: "sau mỗi đợt giông gió lớn", en: "after major rainstorms or strong winds" },
      { vi: "trong buổi kiểm tra chung cùng gia đình", en: "during a regular family orchard walk" },
      { vi: "khi phối hợp cùng tổ hợp tác địa phương", en: "while coordinating with a local cooperative" },
    ],
    dimsC: [
      {
        qVi: (a, b) => `Thực hiện việc ${a} ${b} thế nào cho gọn và đỡ tốn công?`,
        qEn: (a, b) => `How can I carry out ${a} ${b} efficiently without extra labor?`,
        aVi: (a, b) => `Tôi gợi ý bạn chia vườn thành từng ô nhỏ theo hàng, mỗi lần làm gọn một khu để dễ kiểm soát và không bỏ sót. Kết hợp việc ${a.vi} với buổi đi kiểm tra đọt non định kỳ sẽ tiết kiệm thời gian mà vẫn giữ vườn sạch khỏe.`,
        aEn: (a, b) => `Divide your orchard into small blocks by row so each session stays manageable and nothing is missed. Pairing ${a.en} with your routine flush inspection saves effort while keeping trees resilient.`,
      },
      {
        qVi: (a, b) => `Việc ${a} ${b} giúp ích gì cho phòng ngừa bệnh chổi rồng?`,
        qEn: (a, b) => `How does ${a} ${b} help lower witches' broom risk?`,
        aVi: (a, b) => `Khi bạn duy trì ${a.vi} ${b.vi}, tán nhãn thông thoáng hơn, cây khỏe đều, giảm nơi trú ẩn cho nhện và sâu hại đồng thời giúp bạn phát hiện sớm chồi biến dạng ngay từ đầu.`,
        aEn: (a, b) => `Keeping up with ${a.en} ${b.en} improves canopy health and airflow, limits shelter for mites and pests, and makes unusual shoot deformations much easier to spot early.`,
      },
      {
        qVi: (a, b) => `Lỗi nào người trồng hay gặp khi làm ${a} ${b}?`,
        qEn: (a, b) => `What common mistake happens during ${a} ${b}?`,
        aVi: (a, b) => `Sai lầm thường gặp là làm qua loa lúc bận rộn, quên vệ sinh dụng cụ giữa các cây hoặc bỏ qua các đầu cành cao khuất nắng. Bạn chỉ cần làm đều tay và kiểm tra kỹ vài cây đại diện mỗi hàng là hiệu quả tăng rõ.`,
        aEn: (a, b) => `Common slip-ups include rushing through rows, skipping tool sanitation between trees, and ignoring high shaded tips. Steady checks across representative trees in every row make a big difference.`,
      },
      {
        qVi: (a, b) => `Dấu hiệu nào cho thấy việc ${a} ${b} đang đi đúng hướng?`,
        qEn: (a, b) => `What signs show ${a} ${b} is working well?`,
        aVi: (a, b) => `Cơi đọt non bật lên đều, phiến lá xanh mượt và mở thẳng, không tụ chùm xoăn bất thường; bên trong tán sáng thoáng và khô ráo nhanh sau cơn mưa. Đó là nền tảng tốt để vườn nhãn của bạn bền cây.`,
        aEn: (a, b) => `New flushes emerge evenly with smooth, open green leaves and no abnormal bunching, while inner canopies dry quickly after rain. Those are strong signs of healthy orchard balance.`,
      },
      {
        qVi: (a, b) => `Ai có thể hỗ trợ tôi lên kế hoạch ${a} ${b} bài bản hơn?`,
        qEn: (a, b) => `Who can help plan ${a} ${b} more systematically?`,
        aVi: (a, b) => `Bạn có thể trao đổi cùng cán bộ khuyến nông xã/huyện, tổ hợp tác trồng nhãn địa phương hoặc trạm bảo vệ thực vật để cập nhật quy trình phù hợp với thời tiết và giống nhãn tại vườn của bạn.`,
        aEn: (a, b) => `Local agricultural extension officers, grower cooperatives, or plant protection stations can tailor schedules to your region's weather patterns and longan varieties.`,
      },
      {
        qVi: (a, b) => `Nếu chỉ có ít thời gian, nên ưu tiên phần nào của việc ${a} ${b}?`,
        qEn: (a, b) => `When short on time, which part of ${a} ${b} should I prioritize?`,
        aVi: (a, b) => `Hãy ưu tiên các hàng giáp ranh vườn khác, cây đứng đầu hướng gió và những cây từng có dấu hiệu lạ vụ trước. Làm kỹ vùng rủi ro cao trước luôn mang lại hiệu quả phòng ngừa tốt hơn.`,
        aEn: (a, b) => `Prioritize border rows, windward trees, and any tree flagged in the previous season. Focusing on higher-risk spots first gives the best preventive return.`,
      },
      {
        qVi: (a, b) => `Làm sao để cả nhà nhớ lịch ${a} ${b} đều đặn hơn?`,
        qEn: (a, b) => `How can my family stay consistent with ${a} ${b}?`,
        aVi: (a, b) => `Bạn có thể dán tờ lịch giấy ngắn gần nhà kho hoặc đặt nhắc hẹn trên điện thoại mỗi tuần. Ghi một dấu tick nhỏ sau khi xong việc ${a.vi} giúp theo dõi rất nhẹ nhàng và không bị quên.`,
        aEn: (a, b) => `Post a small checklist near the shed or set a weekly phone reminder. Checking off ${a.en} keeps everyone aligned without extra effort.`,
      },
      {
        qVi: (a, b) => `Cần chuẩn bị dụng cụ gì gọn nhẹ khi làm ${a} ${b}?`,
        qEn: (a, b) => `What simple tools should I bring when doing ${a} ${b}?`,
        aVi: (a, b) => `Chỉ cần kéo tỉa sạch, khăn lau khử khuẩn, vài sợi dây màu đánh dấu cây nghi ngờ, sổ tay nhỏ và điện thoại để chụp ảnh nếu gặp lá lạ. Bộ đồ gọn như vậy đủ dùng cho hầu hết buổi thăm vườn.`,
        aEn: (a, b) => `Bring clean shears, sanitizing wipes, a few colored ribbons for flagging suspect trees, a small notebook, and your phone for quick photos. That light kit covers most rounds.`,
      },
      {
        qVi: (a, b) => `Chi phí duy trì ${a} ${b} có tốn kém không?`,
        qEn: (a, b) => `Is maintaining ${a} ${b} expensive?`,
        aVi: (a, b) => `Đa phần công việc phòng ngừa chỉ tốn công sắp xếp đều đặn và ít vật tư cơ bản, nhưng giúp bạn tiết kiệm rất nhiều tiền xử lý rủi ro về sau. Phòng từ sớm luôn nhẹ gánh hơn nhiều.`,
        aEn: (a, b) => `Most preventive habits rely mainly on steady routine and basic supplies, helping you avoid far heavier losses later on. Early prevention is consistently more affordable.`,
      },
      {
        qVi: (a, b) => `Sau khi hoàn thành ${a} ${b}, có cần ghi chú gì lại không?`,
        qEn: (a, b) => `After finishing ${a} ${b}, what brief note is worth keeping?`,
        aVi: (a, b) => `Bạn chỉ cần ghi ngày thực hiện, khu vực hàng cây đã làm và số cây cần theo dõi thêm (nếu có). Vài dòng ngắn gọn sau vài tháng sẽ thành nhật ký vườn rất quý giá.`,
        aEn: (a, b) => `Write down the date, rows covered, and any trees flagged for follow-up. A few short lines build a valuable orchard history over the season.`,
      },
    ],
  },
  {
    id: "cham_soc_giai_doan",
    labelVi: "Chăm sóc theo giai đoạn",
    labelEn: "Growth stages",
    dimsA: [
      { vi: "tưới nước giữ ẩm đều", en: "keeping soil moisture evenly balanced" },
      { vi: "khai thông rãnh thoát nước vùng rễ", en: "maintaining good drainage around roots" },
      { vi: "bón phân cân đối theo khuyến cáo kỹ thuật", en: "applying balanced nutrition per local advice" },
      { vi: "giữ tán đón sáng đều hai bên", en: "shaping the canopy for even sunlight" },
      { vi: "theo dõi mật độ sâu bệnh thông thường", en: "tracking common pest levels" },
      { vi: "bảo vệ bộ rễ tơ quanh vùng tán", en: "protecting feeder roots under the drip line" },
      { vi: "tỉa bớt chồi vượt không cần thiết", en: "trimming unnecessary water sprouts" },
      { vi: "che phủ hữu cơ giữ ẩm mặt đất", en: "using light mulch to conserve surface moisture" },
      { vi: "hỗ trợ cây hồi sức sau thời tiết cực đoan", en: "helping trees recover after extreme weather" },
      { vi: "đánh giá độ đồng đều của cơi đọt mới", en: "checking uniformity of new leaf flushes" },
    ],
    dimsB: [
      { vi: "khi cây nhãn mới xuống giống", en: "right after planting" },
      { vi: "trong giai đoạn kiến thiết cơ bản", en: "during early structural growth" },
      { vi: "khi cây đang ra cơi đọt", en: "during leaf flushing" },
      { vi: "khi cây chuẩn bị làm bông ra hoa", en: "during flower preparation" },
      { vi: "khi cây đang nuôi trái", en: "during fruit development" },
      { vi: "sau khi thu hoạch cần phục hồi", en: "during post-harvest recovery" },
      { vi: "vào những tuần đầu mùa khô", en: "during the early dry season" },
      { vi: "trong giai đoạn mưa nhiều kéo dài", en: "during prolonged heavy rains" },
      { vi: "trên các cây vừa mới phục hồi sau tỉa tán", en: "on trees recovering right after pruning" },
      { vi: "trên nhóm cây tơ đang chuẩn bị cho vụ bói", en: "on young trees nearing their first crop" },
    ],
    dimsC: [
      {
        qVi: (a, b) => `Việc ${a} ${b} cần lưu ý điều gì quan trọng nhất?`,
        qEn: (a, b) => `What matters most for ${a} ${b}?`,
        aVi: (a, b) => `Nguyên tắc quan trọng là giữ sức cây ổn định, tránh để cây bị sốc khô đột ngột hay úng kéo dài ${b.vi}. Khi bạn thực hiện ${a.vi} vừa phải theo thực tế đất và tán lá, cây sẽ ra đọt khỏe hơn.`,
        aEn: (a, b) => `Focus on keeping tree vigor steady—avoid sudden drought stress or prolonged waterlogging ${b.en}. Adjust ${a.en} based on actual soil and canopy conditions for healthier shoots.`,
      },
      {
        qVi: (a, b) => `Sai lầm nào trong việc ${a} ${b} dễ làm lá non suy yếu?`,
        qEn: (a, b) => `What mistake in ${a} ${b} can weaken young foliage?`,
        aVi: (a, b) => `Làm quá tay hoặc thay đổi đột ngột (tưới quá sũng, lạm dụng phân đạm hoặc để gốc bí ẩm lâu ngày) đều khiến đọt non yếu mềm và dễ bị sâu bệnh. Bạn nên điều chỉnh từng bước và hỏi kỹ thuật viên địa phương nếu chưa chắc.`,
        aEn: (a, b) => `Overdoing things suddenly—such as heavy overwatering or excess nitrogen—can produce soft, vulnerable flushes. Make gradual adjustments and check with local advisors when unsure.`,
      },
      {
        qVi: (a, b) => `Cách ${a} ${b} có liên quan gì tới nguy cơ chổi rồng không?`,
        qEn: (a, b) => `How does ${a} ${b} relate to witches' broom risk?`,
        aVi: (a, b) => `Chăm sóc tốt không tự thay thế phòng bệnh, nhưng giúp cây nhãn của bạn đủ sức đề kháng và tránh tán ẩm rậm thuận lợi cho nhện, côn trùng phát sinh. Nếu có đọt non biến dạng, bạn vẫn phải kiểm tra riêng.`,
        aEn: (a, b) => `Good care cannot replace disease screening, yet strong well-balanced trees avoid overly dense, stressed growth favored by pests. Always inspect distorted shoots separately if they appear.`,
      },
      {
        qVi: (a, b) => `Dấu hiệu nào cho thấy cây phản hồi tốt với việc ${a} ${b}?`,
        qEn: (a, b) => `How can I tell the tree responds well to ${a} ${b}?`,
        aVi: (a, b) => `Phiến lá giãn phẳng, gân lá rõ nét, màu xanh đều, đọt vươn khỏe và đất quanh gốc thoát ẩm tốt. Bạn có thể chụp một ảnh lá mẫu vào mỗi đợt cơi để tự so sánh giữa các vụ.`,
        aEn: (a, b) => `Leaves expand flat with clear veins and even green color, shoots grow steadily, and soil drains cleanly. Saving one reference photo per flush helps track progress across seasons.`,
      },
      {
        qVi: (a, b) => `Khi nào nên hỏi cán bộ kỹ thuật trước khi điều chỉnh việc ${a} ${b}?`,
        qEn: (a, b) => `When should I consult an advisor before adjusting ${a} ${b}?`,
        aVi: (a, b) => `Bạn hãy hỏi cán bộ kỹ thuật ngay khi thấy nhiều cây đồng loạt chững đọt, vàng lá không rõ lý do hoặc xuất hiện chồi xoăn bất thường trên hơn vài nhánh. Không nên tự ý phối trộn nhiều loại chế phẩm cùng lúc.`,
        aEn: (a, b) => `Consult an advisor whenever multiple trees stall together, yellow unexpectedly, or show curled shoot clusters across several branches. Avoid mixing multiple products without guidance.`,
      },
      {
        qVi: (a, b) => `Nếu cây phản ứng chậm sau khi thực hiện ${a} ${b}, tôi cần kiểm tra yếu tố nào trước?`,
        qEn: (a, b) => `If trees respond slowly after ${a} ${b}, what should I check first?`,
        aVi: (a, b) => `Bạn nên xem độ ẩm đất ở độ sâu khoảng 10–15 cm, kiểm tra vùng rễ có bị đọng nước không và quan sát thêm vài lá non trên ngọn. Kiểm tra gốc rễ và thời tiết gần đây thường chỉ ra nguyên nhân rất nhanh.`,
        aEn: (a, b) => `Check soil moisture about 10–15 cm deep, look for standing water around the root zone, and inspect fresh top shoots. Root conditions and recent weather usually explain slow responses quickly.`,
      },
      {
        qVi: (a, b) => `Nên ghi lại thông tin gì khi thực hiện ${a} ${b} qua từng vụ?`,
        qEn: (a, b) => `What should I log about ${a} ${b} across seasons?`,
        aVi: (a, b) => `Bạn ghi ngắn ngày làm, lượng nước/chăm sóc mức tương đối và tình trạng thời tiết hôm đó. Đối chiếu vài vụ liên tiếp giúp bạn hiểu rõ nhịp sinh trưởng của vườn nhãn nhà mình hơn.`,
        aEn: (a, b) => `Note the date, general care level, and weather conditions that day. Comparing notes across seasons helps you understand your orchard's natural rhythm.`,
      },
      {
        qVi: (a, b) => `Có nên áp dụng giống hệt việc ${a} ${b} cho cả cây khỏe và cây đang yếu không?`,
        qEn: (a, b) => `Should I apply the exact same ${a} ${b} to healthy and weakened trees alike?`,
        aVi: (a, b) => `Không nên bạn nhé. Cây đang yếu hoặc nghi có vấn đề nên được chăm nhẹ nhàng và theo dõi riêng thay vì ép ra đọt cùng lúc với cây khỏe.`,
        aEn: (a, b) => `No, adjust gently. Weakened or suspect trees should receive lighter care and separate monitoring rather than being pushed on the same schedule as vigorous ones.`,
      },
      {
        qVi: (a, b) => `Làm sao phối hợp việc ${a} ${b} với lịch thăm vườn phát hiện chổi rồng?`,
        qEn: (a, b) => `How do I pair ${a} ${b} with routine witches' broom scouting?`,
        aVi: (a, b) => `Mỗi lần ra vườn thực hiện ${a.vi}, bạn dành thêm 3–5 phút nhìn kỹ vài đầu đọt non ở các hàng rìa. Ghép chung hai việc giúp tiết kiệm công đi lại mà không bao giờ bỏ quên giai đoạn nhạy cảm.`,
        aEn: (a, b) => `Whenever you head out for ${a.en}, spend an extra 3–5 minutes glancing at new shoot tips on outer rows. Bundling both habits saves trips and keeps scouting consistent.`,
      },
      {
        qVi: (a, b) => `Khi thời tiết đổi bất chợt lúc đang ${a} ${b}, tôi nên phản ứng thế nào?`,
        qEn: (a, b) => `If weather shifts suddenly during ${a} ${b}, how should I adapt?`,
        aVi: (a, b) => `Bạn hãy tạm giãn nhịp tác động mạnh, ưu tiên giữ thoát nước tốt nếu mưa lớn hoặc che giữ ẩm nhẹ nếu nắng gắt, rồi chờ cây ổn định 2–3 ngày mới điều chỉnh tiếp.`,
        aEn: (a, b) => `Pause heavy adjustments temporarily, ensure good drainage in heavy rain or gentle moisture retention in heat, and wait 2–3 days for trees to settle before resuming.`,
      },
    ],
  },
  {
    id: "thoi_tiet_mua_vu",
    labelVi: "Thời tiết & mùa vụ",
    labelEn: "Weather & seasons",
    dimsA: [
      { vi: "mưa dầm kéo dài nhiều ngày", en: "days of continuous rain" },
      { vi: "nắng nóng gay gắt giữa trưa", en: "intense midday heat" },
      { vi: "sương mù ẩm vào sáng sớm", en: "heavy damp morning fog" },
      { vi: "gió mạnh sau cơn giông", en: "strong gusts after a thunderstorm" },
      { vi: "nhiệt độ ngày đêm chênh lệch lớn", en: "wide day-to-night temperature swings" },
      { vi: "khô hạn kéo dài ít mưa", en: "an extended dry spell" },
      { vi: "đọng nước cục bộ sau mưa lớn", en: "temporary standing water after heavy rain" },
      { vi: "thời điểm chuyển mùa nắng sang mưa", en: "the shift from dry to rainy weather" },
      { vi: "thời điểm chuyển mùa mưa sang lạnh", en: "the shift from rainy to cool weather" },
      { vi: "độ ẩm không khí cao liên tục", en: "persistently high humidity" },
    ],
    dimsB: [
      { vi: "ở vườn đất thấp dễ giữ ẩm", en: "in low-lying moisture-retaining soil" },
      { vi: "ở vườn đất cát nhanh thoát nước", en: "in fast-draining sandy soil" },
      { vi: "ở vườn có tán lá giao nhau dày", en: "in an orchard with touching canopies" },
      { vi: "ở vườn vừa mới cắt tỉa cành", en: "in a recently pruned orchard" },
      { vi: "ở vườn đang bật cơi đọt non", en: "in an orchard pushing new flushes" },
      { vi: "ở vườn đang trong giai đoạn nuôi trái", en: "in an orchard sizing fruit" },
      { vi: "ở vườn giáp sông gió lùa nhiều", en: "in a breezy riverside orchard" },
      { vi: "ở vườn đất đồi có độ dốc nhẹ", en: "in a gently sloped hillside orchard" },
      { vi: "trên cây nhãn mới trồng năm đầu", en: "on first-year newly planted trees" },
      { vi: "trên cây nhãn trồng chậu ban công", en: "on potted balcony longan trees" },
    ],
    dimsC: [
      {
        qVi: (a, b) => `Khi gặp ${a} ${b}, lá và chồi nhãn thường chịu ảnh hưởng ra sao?`,
        qEn: (a, b) => `How does ${a} ${b} typically affect longan leaves and shoots?`,
        aVi: (a, b) => `Thời tiết ${a.vi} có thể làm lá non tạm thời cụp, cháy mép, kém xanh hoặc chậm vươn đọt ${b.vi}. Đây thường là phản ứng tự nhiên khi cây bị căng thẳng thời tiết, nhưng bạn vẫn nên xem kỹ có chồi xoăn tụ chùm bất thường kèm theo không.`,
        aEn: (a, b) => `Conditions like ${a.en} can temporarily droop, scorch, pale, or slow young shoots ${b.en}. That is often normal weather stress, though you should still check carefully for tight curled shoot clusters.`,
      },
      {
        qVi: (a, b) => `Liệu ${a} ${b} có tạo biểu hiện dễ nhầm với bệnh chổi rồng không?`,
        qEn: (a, b) => `Can ${a} ${b} cause symptoms mistaken for witches' broom?`,
        aVi: (a, b) => `Có thể gây nhầm lẫn tạm thời, nhất là khi lá non xoăn nhẹ hoặc đổi màu sau đợt nắng gắt hay mưa lạnh. Khác biệt chính là sau khi thời tiết dịu lại, lá do sốc thời tiết thường hồi dần và không tụ thành chùm dày dạng bó chổi.`,
        aEn: (a, b) => `Yes, temporary leaf curl or discoloration from extreme heat or chilly rain can look misleading. Weather-stressed leaves generally settle once conditions stabilize, unlike persistent broom-like clusters.`,
      },
      {
        qVi: (a, b) => `Trong điều kiện ${a} ${b}, nên đi thăm vườn vào lúc nào là tốt nhất?`,
        qEn: (a, b) => `During ${a} ${b}, what is the best time of day to inspect the orchard?`,
        aVi: (a, b) => `Tôi gợi ý bạn đi vào buổi sáng khi trời đã ráo sương hoặc cuối chiều dịu nắng. Tránh đi kiểm tra sát tán hoặc cắt tỉa khi lá còn ướt đẫm để giảm lây bẩn qua tay áo và dụng cụ.`,
        aEn: (a, b) => `Inspect in the late morning once dew dries or in the late afternoon when light softens. Avoid pruning while foliage is soaking wet to reduce accidental spread on hands and tools.`,
      },
      {
        qVi: (a, b) => `Chụp ảnh sàng lọc lúc ${a} ${b} cần chú ý mẹo gì?`,
        qEn: (a, b) => `What photo tips help during ${a} ${b}?`,
        aVi: (a, b) => `Bạn nên chờ lá ráo bớt giọt nước, che bóng nhẹ nếu nắng gắt gây chói lóa và giữ chắc tay tránh gió rung làm nhòe ảnh. Một tấm ảnh rõ nét sẽ giúp kết quả sàng lọc đáng tin hơn nhiều.`,
        aEn: (a, b) => `Wait for heavy droplets to dry, shield harsh glare if sunny, and steady your hands against wind blur. A sharp daylight photo noticeably improves screening reliability.`,
      },
      {
        qVi: (a, b) => `Sau đợt ${a} ${b}, cần theo dõi lại cây trong bao lâu?`,
        qEn: (a, b) => `After ${a} ${b}, how long should I keep monitoring affected shoots?`,
        aVi: (a, b) => `Bạn nên kiểm tra lại sau 5–7 ngày và chụp lại cùng một cành sau 2 tuần. Nếu phần đọt mới vẫn nhỏ, xoăn và tụ chùm dày khi thời tiết đã ổn định, hãy trao đổi ngay với cán bộ khuyến nông địa phương.`,
        aEn: (a, b) => `Recheck after 5–7 days and photograph the same shoot again after 2 weeks. If new growth stays small, curled, and tightly bunched once weather normalizes, contact a local extension officer.`,
      },
      {
        qVi: (a, b) => `Đang có ${a} ${b} thì tôi có nên hoãn cắt tỉa tạo tán không?`,
        qEn: (a, b) => `During ${a} ${b}, should I postpone canopy pruning?`,
        aVi: (a, b) => `Nếu trời còn ẩm ướt, mưa dầm hoặc gió mạnh, bạn nên hoãn cắt tỉa sang ngày nắng ráo để vết cắt mau khô và hạn chế rủi ro nấm bệnh xâm nhập.`,
        aEn: (a, b) => `If weather is wet, stormy, or intensely stressful, postpone pruning until dry calm weather so cut surfaces heal cleanly with lower infection risk.`,
      },
      {
        qVi: (a, b) => `Những vị trí nào trong vườn chịu ảnh hưởng sớm nhất khi gặp ${a} ${b}?`,
        qEn: (a, b) => `Which orchard spots show effects first during ${a} ${b}?`,
        aVi: (a, b) => `Thường là các hàng cây rìa vườn, vùng trũng dễ đọng ẩm hoặc những tán lá dày ít lọt gió. Bạn kiểm tra nhanh các điểm đó trước sẽ tiết kiệm thời gian mà vẫn nắm sát tình hình.`,
        aEn: (a, b) => `Outer border rows, low spots that trap moisture, and overly dense canopies usually respond first. Checking those spots first gives a quick accurate snapshot.`,
      },
      {
        qVi: (a, b) => `Tôi có nên ghi lại thời tiết ${a} ${b} kèm theo ảnh chụp trên Nhãn Xanh không?`,
        qEn: (a, b) => `Should I mention ${a} ${b} in chat alongside my screening photo?`,
        aVi: (a, b) => `Rất nên bạn nhé! Khi bạn kể thêm thời tiết vài ngày gần đây bên mục Trò chuyện, hệ thống sẽ kết hợp lời kể cùng ảnh chụp để nhận xét sát thực tế hơn.`,
        aEn: (a, b) => `Yes, definitely! Sharing recent weather notes inside Chat lets the app combine your field context with the leaf photo for more accurate screening.`,
      },
      {
        qVi: (a, b) => `Làm sao giúp cây đỡ sốc sau đợt ${a} ${b}?`,
        qEn: (a, b) => `How can I help trees settle gently after ${a} ${b}?`,
        aVi: (a, b) => `Giữ thoát nước thông thoáng khi mưa nhiều, giữ ẩm nhẹ vùng gốc khi khô nóng và tạm chưa thúc phân mạnh ngay. Đợi cây hồi nhịp vài ngày bạn mới chăm sóc trở lại bình thường.`,
        aEn: (a, b) => `Ensure clean drainage after heavy rain, conserve light moisture in heat, and hold off on heavy feeding until trees recover balance over a few days.`,
      },
      {
        qVi: (a, b) => `Gặp ${a} ${b} có làm tăng số lượng nhện hoặc côn trùng trên chồi non không?`,
        qEn: (a, b) => `Can ${a} ${b} influence mite or insect activity on young shoots?`,
        aVi: (a, b) => `Một số kiểu thời tiết như nắng nóng khô hay chuyển mùa rất thuận lợi cho nhện nhỏ và côn trùng chích hút phát sinh. Bạn nên soi thêm mặt dưới lá non mỗi tuần để phát hiện sớm.`,
        aEn: (a, b) => `Certain shifts—especially warm dry spells or seasonal transitions—can boost mite and insect numbers. Weekly underside checks help catch buildups early.`,
      },
    ],
  },
  {
    id: "chup_anh_sang_loc",
    labelVi: "Chụp ảnh & kết quả",
    labelEn: "Photos & results",
    dimsA: [
      { vi: "ảnh chụp bị ngược sáng mặt trời", en: "backlit photos against the sun" },
      { vi: "ảnh bị mờ nhòe do tay rung hoặc gió", en: "blurry photos from wind or hand shake" },
      { vi: "ảnh chụp quá xa cả tán cây", en: "photos taken too far from the canopy" },
      { vi: "lá còn ướt mưa nên bị bóng lóa", en: "wet leaves reflecting bright glare" },
      { vi: "ảnh chụp thiếu sáng trong tán rậm", en: "dark photos inside deep shade" },
      { vi: "chụp dính chùm quả nhãn thay vì lá", en: "photos showing fruit clusters instead of leaves" },
      { vi: "quá nhiều lá chồng chéo nhau trong khung", en: "crowded overlapping leaves in one frame" },
      { vi: "nền đất hoặc bầu trời phía sau quá rối", en: "busy soil or sky backgrounds" },
      { vi: "lá có vết sâu cắn kèm bụi bẩn", en: "dusty leaves with insect chew marks" },
      { vi: "kết quả báo độ tin cậy chưa cao", en: "results returning low confidence" },
    ],
    dimsB: [
      { vi: "bằng điện thoại màn hình nhỏ đời cũ", en: "on an older small-screen phone" },
      { vi: "ngoài vườn lúc trời nắng gắt", en: "outdoors in harsh midday sun" },
      { vi: "vào sáng sớm ánh sáng còn yếu", en: "in dim early morning light" },
      { vi: "lúc chiều muộn sắp tối", en: "in late afternoon light" },
      { vi: "khi chọn ảnh cũ lưu sẵn trong máy", en: "when uploading an older gallery photo" },
      { vi: "khi gửi trực tiếp trong khung Trò chuyện", en: "when sending right inside Chat" },
      { vi: "khi đứng dưới tán cây có nắng đốm lốm đốm", en: "under dappled shade beneath the canopy" },
      { vi: "khi chụp bằng một tay lúc giữ cành", en: "when shooting one-handed while holding a twig" },
      { vi: "khi ảnh được gửi qua ứng dụng chat nén nhỏ", en: "when using a compressed photo shared via messaging apps" },
      { vi: "khi màn hình bị chói khó nhìn lấy nét", en: "when screen glare makes focus hard to check" },
    ],
    dimsC: [
      {
        qVi: (a, b) => `Tại sao gặp tình huống ${a} ${b} thì ứng dụng dễ báo chưa chắc chắn?`,
        qEn: (a, b) => `Why does ${a} ${b} often lead to an uncertain result?`,
        aVi: (a, b) => `Khi gặp ${a.vi} ${b.vi}, đường gân lá và hình dạng chồi non bị che khuất nên hệ thống không thể đánh giá tự tin. Thay vì đoán mò, Nhãn Xanh sẽ hạ độ tin cậy và gợi ý bạn chụp lại hoặc trả lời 4 câu hỏi xác nhận nhanh.`,
        aEn: (a, b) => `With ${a.en} ${b.en}, leaf veins and shoot shapes are obscured, so screening cannot be confident. Rather than guessing, Nhãn Xanh lowers confidence and suggests a retake or the 4 quick confirmation questions.`,
      },
      {
        qVi: (a, b) => `Mẹo khắc phục nhanh khi bị ${a} ${b} là gì?`,
        qEn: (a, b) => `What is a quick fix for ${a} ${b}?`,
        aVi: (a, b) => `Bạn hãy đứng quay lưng về phía nắng, đưa camera cách lá khoảng 20–30 cm, chạm màn hình để lấy nét đúng chồi lá nhãn và giữ yên tay 1 giây rồi bấm chụp. Nền gọn và đủ sáng là cải thiện rõ ngay.`,
        aEn: (a, b) => `Stand with sunlight behind you, hold the phone 20–30 cm from the shoot, tap to focus on the leaf, and steady for one second before shooting. Keep unrelated clutter out of the frame.`,
      },
      {
        qVi: (a, b) => `Trong trường hợp ${a} ${b}, tôi nên chụp thêm mấy tấm ảnh?`,
        qEn: (a, b) => `For ${a} ${b}, how many extra photos should I take?`,
        aVi: (a, b) => `Thường chỉ cần 2 tấm rõ nét: 1 tấm cận cảnh lá/chồi nghi ngờ nhất và 1 tấm lùi lại một chút để thấy cả nhánh xung quanh. Bạn gửi từng tấm sẽ dễ đối chiếu hơn.`,
        aEn: (a, b) => `Two sharp photos are usually ideal: one close-up of the main suspect shoot and one slightly wider shot showing nearby leaves for context. Screen them one by one for clarity.`,
      },
      {
        qVi: (a, b) => `Giữ khoảng cách bao xa là hợp lý để tránh ${a} ${b}?`,
        qEn: (a, b) => `What camera distance works best to avoid ${a} ${b}?`,
        aVi: (a, b) => `Khoảng 1 đến 1,5 gang tay (tầm 20–30 cm) là dễ lấy nét nhất với hầu hết điện thoại. Đừng dí quá sát làm mờ nét, cũng đừng đứng quá xa làm lá quá nhỏ khó quan sát.`,
        aEn: (a, b) => `About 20–30 cm (roughly a hand-span and a half) works best on most phones. Closer blurs focus; farther makes leaf details too tiny to inspect.`,
      },
      {
        qVi: (a, b) => `Nếu đã bị ${a} ${b}, tôi có cần trả lời 4 câu hỏi xác nhận bên dưới kết quả không?`,
        qEn: (a, b) => `After ${a} ${b}, should I answer the 4 quick confirmation questions?`,
        aVi: (a, b) => `Rất nên bạn nhé! Bốn câu hỏi ngắn về hình dáng lá, độ tụ chùm và tình trạng xung quanh giúp bổ sung thông tin thực địa mà ảnh chụp còn thiếu, từ đó tôi gợi ý bước tiếp theo sát hơn.`,
        aEn: (a, b) => `Yes, definitely! Those 4 short questions add real-world symptom context that a single photo can miss, giving more practical next-step guidance.`,
      },
      {
        qVi: (a, b) => `Có nên dùng đèn flash điện thoại để chữa ${a} ${b} không?`,
        qEn: (a, b) => `Should I use phone flash to fix ${a} ${b}?`,
        aVi: (a, b) => `Tôi khuyến nghị bạn hạn chế dùng flash dí sát vì rất dễ gây chói trắng phiến lá và mất màu thật của lá non. Nếu trời thiếu sáng, bạn có thể nghiêng nhẹ cành về phía ánh sáng tự nhiên bên ngoài tán.`,
        aEn: (a, b) => `Better to avoid close-range flash because it washes out true leaf color with harsh glare. Instead, tilt the shoot gently toward natural open daylight.`,
      },
      {
        qVi: (a, b) => `Làm sao biết tấm ảnh đã đủ nét sau khi tránh được ${a} ${b}?`,
        qEn: (a, b) => `How can I tell my photo is sharp enough after fixing ${a} ${b}?`,
        aVi: (a, b) => `Bạn chỉ cần nhìn nhanh xem đường gân chính của lá và mép chồi non có sắc rõ không. Nếu phóng nhẹ trên màn hình vẫn thấy rành mạch, tấm ảnh đó rất tốt để sàng lọc.`,
        aEn: (a, b) => `Check quickly whether the main leaf veins and young shoot edges look crisp. If details stay clear when lightly zoomed in, the photo is ready for screening.`,
      },
      {
        qVi: (a, b) => `Gặp ${a} ${b} thì có cần dùng chế độ zoom trên điện thoại không?`,
        qEn: (a, b) => `Should I use digital zoom when dealing with ${a} ${b}?`,
        aVi: (a, b) => `Không nên zoom số nhiều vì ảnh dễ vỡ hạt và giảm độ nét. Thay vào đó bạn cứ bước lại gần hơn hoặc nhẹ nhàng đưa tay cầm cành ổn định ở khoảng cách 20–30 cm.`,
        aEn: (a, b) => `Avoid heavy digital zoom since it softens and pixels the leaf. Simply step closer and steady the shoot around 20–30 cm from the lens.`,
      },
      {
        qVi: (a, b) => `Nếu chụp cùng một lá mà vẫn bị ${a} ${b}, tôi nên đổi sang góc nào?`,
        qEn: (a, b) => `If the same leaf still hits ${a} ${b}, what alternate angle should I try?`,
        aVi: (a, b) => `Bạn hãy xoay nhẹ góc khoảng 45 độ để tránh bóng đổ và ánh sáng gắt, hoặc đưa một tấm bìa tối màu hay lòng bàn tay phía sau để tách nền gọn hơn.`,
        aEn: (a, b) => `Rotate about 45 degrees to dodge glare or shadows, or place a plain dark surface or your palm softly behind the leaf to clean up the background.`,
      },
      {
        qVi: (a, b) => `Khi ảnh bị ${a} ${b}, có nên xóa bớt ảnh cũ hay giữ để đối chiếu?`,
        qEn: (a, b) => `When a shot runs into ${a} ${b}, should I keep it or discard it?`,
        aVi: (a, b) => `Bạn nên chụp lại một tấm rõ hơn để sàng lọc chính xác, còn ảnh quá mờ có thể xóa cho nhẹ máy. Chỉ cần giữ lại các tấm rõ nét có ghi ngày để theo dõi diễn biến.`,
        aEn: (a, b) => `Retake a sharper photo for reliable screening and feel free to clear overly blurry shots to save storage. Keep only crisp dated shots for tracking progress.`,
      },
    ],
  },
  {
    id: "an_toan_khuyen_nong",
    labelVi: "An toàn & khuyến nông",
    labelEn: "Safety & extension",
    dimsA: [
      { vi: "vì sao ứng dụng không tự kê liều thuốc hóa học", en: "why the app never prescribes chemical doses" },
      { vi: "chuẩn bị ảnh trước khi gửi cho cán bộ kỹ thuật", en: "preparing photos before contacting extension staff" },
      { vi: "đánh số vị trí từng cây nghi ngờ trong vườn", en: "numbering suspect trees across the orchard" },
      { vi: "hiểu đúng giới hạn của sàng lọc ban đầu", en: "understanding initial screening vs diagnosis" },
      { vi: "trao đổi lịch sự với hộ trồng nhãn sát bên", en: "coordinating with neighboring longan growers" },
      { vi: "giữ an toàn cơ thể khi cắt tỉa cành cao", en: "staying safe when pruning high limbs" },
      { vi: "lịch chụp ảnh kiểm tra lại sau hai tuần", en: "two-week follow-up photo tracking" },
      { vi: "tránh mua thuốc theo lời đồn thiếu kiểm chứng", en: "avoiding unverified rumor-based products" },
      { vi: "liên hệ trạm bảo vệ thực vật đúng cách", en: "reaching out to local plant protection offices" },
      { vi: "lưu lịch sử theo dõi qua nhiều đợt đọt", en: "keeping photo notes across several flushes" },
    ],
    dimsB: [
      { vi: "cùng cán bộ khuyến nông xã", en: "with a commune extension officer" },
      { vi: "cùng trạm bảo vệ thực vật huyện", en: "with a district plant protection station" },
      { vi: "trong tổ hợp tác trồng nhãn", en: "inside a local growers cooperative" },
      { vi: "trong gia đình cùng làm vườn", en: "among family members tending the orchard" },
      { vi: "với kỹ thuật viên nông nghiệp địa phương", en: "with a local agricultural technician" },
      { vi: "trong dự án STEM cộng đồng tại trường", en: "in a local school STEM community project" },
      { vi: "khi tham gia buổi tập huấn đầu vụ", en: "during a pre-season training workshop" },
      { vi: "khi gửi hỏi nhanh qua tin nhắn hoặc điện thoại", en: "when sending a quick inquiry by message or phone" },
      { vi: "ở vườn nhãn liên kết bao tiêu nông sản", en: "in a contract-farming orchard group" },
      { vi: "tại vườn mẫu theo dõi sinh trưởng định kỳ", en: "at a local demonstration orchard plot" },
    ],
    dimsC: [
      {
        qVi: (a, b) => `Khi trao đổi về ${a} ${b}, tôi cần chuẩn bị những thông tin gì?`,
        qEn: (a, b) => `What details should I prepare regarding ${a} ${b}?`,
        aVi: (a, b) => `Bạn hãy chuẩn bị 2–3 ảnh rõ nét (cận cảnh và toàn nhánh), ngày bắt đầu thấy dấu hiệu, số cây nghi ngờ, giống nhãn và thời tiết gần đây. Thông tin gọn gàng giúp mọi người hỗ trợ bạn nhanh và sát hơn.`,
        aEn: (a, b) => `Gather 2–3 sharp photos (close-up and branch view), date first seen, number of affected trees, variety, and recent weather. Clear details speed up helpful guidance.`,
      },
      {
        qVi: (a, b) => `Nên đặt câu hỏi ngắn gọn thế nào liên quan tới ${a} ${b}?`,
        qEn: (a, b) => `How can I ask a clear question about ${a} ${b}?`,
        aVi: (a, b) => `Bạn chỉ cần nói rõ: cây nhãn mấy tuổi, đang giai đoạn ra đọt hay mang trái, mới thấy trên mấy cành và đã đánh dấu chưa. Mô tả cụ thể luôn giúp nhận khuyến nghị sát thực tế nhất.`,
        aEn: (a, b) => `Simply share tree age, current growth stage (flush vs fruiting), how many branches look unusual, and whether you have tagged them. Specific context earns the most practical answers.`,
      },
      {
        qVi: (a, b) => `Bao lâu nên cập nhật lại thông tin về ${a} ${b}?`,
        qEn: (a, b) => `How often should I follow up on ${a} ${b}?`,
        aVi: (a, b) => `Thông thường cứ 7 đến 14 ngày kiểm tra một lần, hoặc sớm hơn nếu sau cơn mưa lớn thấy thêm nhiều chồi biến dạng. Lưu lại ảnh từng lần sẽ giúp bạn thấy rõ chiều hướng tăng hay giảm.`,
        aEn: (a, b) => `Every 7–14 days is a good rhythm, or sooner if more distorted shoots appear after heavy rain. Comparing dated photos makes trends immediately clear.`,
      },
      {
        qVi: (a, b) => `Điều gì không nên tự ý làm khi xử lý vấn đề ${a} ${b}?`,
        qEn: (a, b) => `What should I avoid doing on my own regarding ${a} ${b}?`,
        aVi: (a, b) => `Bạn không tự pha nhiều loại thuốc hóa học, không dùng theo đơn truyền miệng chưa có người chuyên môn xác nhận, và không kết luận chắc chắn bệnh chỉ từ một tấm ảnh mờ. An toàn sức khỏe và vườn cây luôn đặt lên đầu.`,
        aEn: (a, b) => `Do not mix unverified chemicals, follow rumor-based recipes without expert confirmation, or diagnose from a single blurry image. Safety for growers and orchards always comes first.`,
      },
      {
        qVi: (a, b) => `Lợi ích thực tế lớn nhất của ${a} ${b} là gì?`,
        qEn: (a, b) => `What is the biggest practical benefit of ${a} ${b}?`,
        aVi: (a, b) => `Việc này giúp bạn phát hiện sớm, tránh tốn tiền vô ích cho thuốc không đúng bệnh, bảo vệ sức khỏe người chăm vườn và giảm nguy cơ lây lan sang các vườn nhãn lân cận.`,
        aEn: (a, b) => `It supports early detection, prevents wasted spending on wrong treatments, protects grower health, and lowers the risk of spread to neighboring orchards.`,
      },
      {
        qVi: (a, b) => `Nếu chưa nhận được phản hồi ngay về ${a} ${b}, tôi nên làm gì trong lúc chờ?`,
        qEn: (a, b) => `While waiting for a reply about ${a} ${b}, what should I do?`,
        aVi: (a, b) => `Bạn giữ nguyên dây đánh dấu trên cây, tạm tách riêng dụng cụ cắt tỉa và tiếp tục chụp lưu ảnh nếu có thay đổi mới. Không tự ý xử lý mạnh tay trước khi có ý kiến chuyên môn.`,
        aEn: (a, b) => `Leave the tree tagged, keep pruning tools separate, and take follow-up photos if symptoms change. Hold off on drastic measures until an expert responds.`,
      },
      {
        qVi: (a, b) => `Có nên chia sẻ kết quả từ Nhãn Xanh khi trao đổi về ${a} ${b} không?`,
        qEn: (a, b) => `Should I share Nhãn Xanh screening notes when discussing ${a} ${b}?`,
        aVi: (a, b) => `Có, bạn có thể xuất tệp CSV hoặc đưa ảnh kèm nhận xét 3 phần từ mục Trò chuyện. Dù vậy hãy luôn nói rõ đây là kết quả sàng lọc ban đầu để cán bộ dễ đối chiếu thực địa.`,
        aEn: (a, b) => `Yes, feel free to share exported CSV notes or the screening summary alongside clear photos. Just mention that it is an initial screening to aid field verification.`,
      },
      {
        qVi: (a, b) => `Nguyên tắc bảo mật và an toàn dữ liệu khi làm việc về ${a} ${b} là gì?`,
        qEn: (a, b) => `What privacy and safety rule applies when handling ${a} ${b}?`,
        aVi: (a, b) => `Bạn không cần ghi thông tin cá nhân nhạy cảm như số điện thoại hay địa chỉ chi tiết vào ảnh. Chỉ cần mã số cây và ngày kiểm tra là đủ để theo dõi rất chuyên nghiệp.`,
        aEn: (a, b) => `Avoid putting sensitive personal details into photos or public logs. Simple tree IDs and inspection dates are enough for clean, private tracking.`,
      },
      {
        qVi: (a, b) => `Nếu có nhiều ý kiến trái ngược quanh ${a} ${b}, tôi nên tin nguồn nào?`,
        qEn: (a, b) => `If I hear conflicting opinions about ${a} ${b}, which source should I trust?`,
        aVi: (a, b) => `Tôi luôn khuyến nghị bạn ưu tiên hướng dẫn từ cán bộ khuyến nông, trạm bảo vệ thực vật địa phương hoặc tài liệu chính thức của ngành nông nghiệp thay vì mẹo truyền miệng chưa kiểm chứng.`,
        aEn: (a, b) => `Always prioritize guidance from official extension officers, plant protection stations, or vetted agricultural publications over unverified word-of-mouth tips.`,
      },
      {
        qVi: (a, b) => `Làm thế nào để ghi nhớ thói quen ${a} ${b} bền vững qua từng vụ?`,
        qEn: (a, b) => `How can I keep up with ${a} ${b} season after season?`,
        aVi: (a, b) => `Hãy đơn giản hóa thành 3 việc ngắn: chụp rõ, ghi ngày và hỏi đúng nơi. Khi thao tác nhẹ nhàng như thói quen hằng tuần, bạn sẽ duy trì rất dễ dàng.`,
        aEn: (a, b) => `Keep it to three simple steps: snap clearly, note the date, and check with the right local advisor. Simple weekly habits stick easily.`,
      },
    ],
  },
  {
    id: "su_dung_ung_dung",
    labelVi: "Sử dụng Nhãn Xanh",
    labelEn: "Using Nhãn Xanh",
    dimsA: [
      { vi: "chụp ảnh ngay ở màn hình Sàng lọc", en: "taking a photo on the Screen tab" },
      { vi: "chọn ảnh có sẵn từ thư viện máy", en: "picking a photo from the gallery" },
      { vi: "gửi ảnh lá trực tiếp trong khung Trò chuyện", en: "sending a leaf photo inside Chat" },
      { vi: "nút micro đọc câu hỏi bằng giọng nói", en: "using the microphone button for voice input" },
      { vi: "chuyển ngôn ngữ Việt – Anh bằng nút VI | EN", en: "switching languages with the VI | EN toggle" },
      { vi: "công tắc đồng ý đóng góp ảnh ẩn danh", en: "the anonymous photo contribution toggle" },
      { vi: "hộp thông báo xin quyền camera và micro", en: "the camera and microphone permission prompt" },
      { vi: "ngân hàng tìm kiếm 10.000 câu hỏi", en: "searching the 10,000 Q&A bank" },
      { vi: "nút tải file CSV và JSON câu hỏi", en: "downloading CSV or JSON Q&A files" },
      { vi: "tùy chọn nạp mô hình offline MobileNetV2", en: "loading an offline MobileNetV2 model" },
    ],
    dimsB: [
      { vi: "trên iPhone dùng trình duyệt Safari", en: "on iPhone Safari" },
      { vi: "trên điện thoại Android dùng Chrome", en: "on Android Chrome" },
      { vi: "khi mạng 4G ngoài vườn yếu chập chờn", en: "on weak 4G signal in the orchard" },
      { vi: "khi lỡ bấm từ chối quyền trình duyệt", en: "after accidentally blocking browser permissions" },
      { vi: "khi mở bằng đường dẫn chia sẻ", en: "when opening from a shared link" },
      { vi: "khi dùng chung máy với người thân", en: "when sharing a device with family" },
      { vi: "sau khi cài ứng dụng ra màn hình chính", en: "after installing the app to the home screen" },
      { vi: "trên máy tính bảng hoặc laptop màn hình lớn", en: "on a tablet or laptop screen" },
      { vi: "khi thiết bị đang bật chế độ tiết kiệm pin", en: "while battery saver mode is turned on" },
      { vi: "khi điện thoại hoàn toàn không có sóng mạng", en: "when the phone is completely offline" },
    ],
    dimsC: [
      {
        qVi: (a, b) => `Cách dùng tính năng ${a} ${b} sao cho đơn giản nhất?`,
        qEn: (a, b) => `What is the easiest way to use ${a} ${b}?`,
        aVi: (a, b) => `Bạn chỉ cần mở đúng mục Sàng lọc hoặc Trò chuyện, bấm vào nút tương ứng được làm chữ to dễ chạm rồi làm theo hướng dẫn ngắn trên màn hình. Ứng dụng ưu tiên thao tác gọn bằng ngón tay cái trên điện thoại.`,
        aEn: (a, b) => `Open either the Screen or Chat tab, tap the large clearly labeled control, and follow the short on-screen prompt. Every primary button is sized for comfortable thumb use on mobile.`,
      },
      {
        qVi: (a, b) => `Nếu gặp trục trặc với ${a} ${b} thì khắc phục thế nào?`,
        qEn: (a, b) => `How do I troubleshoot issues with ${a} ${b}?`,
        aVi: (a, b) => `Bạn hãy kiểm tra lại quyền truy cập trình duyệt (nếu dùng camera/micro), xem kết nối mạng ổn định chưa rồi thử bấm lại hoặc tải lại trang. Nếu chưa bật được micro/camera, bạn vẫn có thể chọn ảnh có sẵn hoặc gõ chữ bình thường.`,
        aEn: (a, b) => `Check browser site permissions (for camera/mic), verify network stability, and retry or reload the page. Even without mic/camera access, gallery uploads and text input continue to work.`,
      },
      {
        qVi: (a, b) => `Khi dùng ${a} ${b}, thông tin riêng tư của tôi có an toàn không?`,
        qEn: (a, b) => `Is my privacy safe while using ${a} ${b}?`,
        aVi: (a, b) => `Ứng dụng không yêu cầu số điện thoại, mật khẩu hay vị trí GPS của bạn. Việc đóng góp ảnh lá nhãn để nghiên cứu đều có công tắc bật/tắt rõ ràng ngay trên màn hình Sàng lọc; ảnh mẫu có sẵn luôn được tự động bỏ qua.`,
        aEn: (a, b) => `The app never asks for your phone number, password, or GPS location. Anonymous photo contribution for research has an explicit on/off switch on the Screen tab, and sample photos are always skipped.`,
      },
      {
        qVi: (a, b) => `Tính năng ${a} ${b} có tốn phí hay hạn mức AI không?`,
        qEn: (a, b) => `Does ${a} ${b} cost money or consume AI quota?`,
        aVi: (a, b) => `Mở giao diện, tra cứu 10.000 câu hỏi, tải CSV/JSON và dùng mô hình MobileNetV2 chạy trực tiếp trên máy đều không tốn lượt AI. Chỉ khi bạn gửi ảnh hoặc câu hỏi mới lên dịch vụ AI máy chủ thì mới tính vào hạn mức chung miễn phí.`,
        aEn: (a, b) => `Browsing the interface, searching the 10,000 Q&A bank, downloading CSV/JSON, and running local MobileNetV2 use zero AI quota. Only new cloud analysis or AI chat requests count toward the free quota.`,
      },
      {
        qVi: (a, b) => `Có cần đăng nhập tài khoản để dùng ${a} ${b} không?`,
        qEn: (a, b) => `Do I need an account login to use ${a} ${b}?`,
        aVi: (a, b) => `Không cần đăng nhập! Bạn mở đường dẫn là dùng ngay được cả hai mục Sàng lọc và Trò chuyện, lịch sử trò chuyện cũng được lưu tạm ngay trên máy để tránh bị mất khi lỡ tải lại trang.`,
        aEn: (a, b) => `No login required! Open the link and use both Screen and Chat immediately. Recent chat messages are saved locally on your device so accidental refreshes do not wipe them.`,
      },
      {
        qVi: (a, b) => `Tại sao kho câu hỏi của Nhãn Xanh chia thành 10 tệp khi dùng ${a} ${b}?`,
        qEn: (a, b) => `Why is the Q&A library split into 10 topic files when using ${a} ${b}?`,
        aVi: (a, b) => `Chia 10 tệp theo chủ đề giúp ứng dụng mở nhanh và tiết kiệm dung lượng 4G hơn nhiều so với tải cả 10.000 câu một lúc. Chủ đề bạn đã xem sẽ tự lưu đệm để lần sau mở lại tức thì ngay cả khi mất mạng.`,
        aEn: (a, b) => `Splitting into 10 topic files keeps startup fast and light on 4G instead of downloading all 10,000 entries at once. Topics you open are cached for instant offline reuse.`,
      },
      {
        qVi: (a, b) => `Tôi có thể dùng kết quả từ ${a} ${b} để hỏi tiếp bên khung Trò chuyện không?`,
        qEn: (a, b) => `Can I carry context from ${a} ${b} into Chat follow-ups?`,
        aVi: (a, b) => `Có! Ứng dụng tự liên thông ngữ cảnh giữa màn hình Sàng lọc và Trò chuyện để câu trả lời tiếp theo bám sát triệu chứng và bức ảnh bạn vừa kiểm tra.`,
        aEn: (a, b) => `Yes! The app bridges context between Screen and Chat so follow-up answers stay aligned with your latest photo and notes.`,
      },
      {
        qVi: (a, b) => `Lỡ đóng trình duyệt khi đang dùng ${a} ${b} thì dữ liệu có mất hết không?`,
        qEn: (a, b) => `If I close the browser during ${a} ${b}, do I lose everything?`,
        aVi: (a, b) => `Các tin nhắn trò chuyện gần đây và các chủ đề câu hỏi đã tải đều được lưu sẵn trên trình duyệt của bạn, nên khi mở lại bạn vẫn xem tiếp được rất tiện.`,
        aEn: (a, b) => `Recent chat messages and previously opened Q&A topics stay cached locally in your browser so you can pick up right where you left off.`,
      },
      {
        qVi: (a, b) => `Có cần cập nhật ứng dụng thủ công khi dùng ${a} ${b} không?`,
        qEn: (a, b) => `Do I need to manually update the app to use ${a} ${b}?`,
        aVi: (a, b) => `Không cần bạn nhé. Khi có bản cải tiến mới và máy bạn có mạng, ứng dụng sẽ tự làm mới nhẹ nhàng mà bạn không phải cài lại từ cửa hàng ứng dụng.`,
        aEn: (a, b) => `No manual updates needed. Whenever you are online, the web app refreshes automatically without reinstalling from an app store.`,
      },
      {
        qVi: (a, b) => `Nếu dùng ${a} ${b} bị chậm đột ngột, tôi nên kiểm tra gì trước?`,
        qEn: (a, b) => `If ${a} ${b} suddenly feels slow, what should I check first?`,
        aVi: (a, b) => `Bạn hãy xem vạch sóng 4G/Wi-Fi, tắt bớt các thẻ trình duyệt chạy ngầm và tải lại nhẹ trang. Nếu lúc đó không có sóng, bạn vẫn có thể mở lại các chủ đề FAQ đã lưu sẵn.`,
        aEn: (a, b) => `Check signal strength, close heavy background browser tabs, and gently reload. When signal drops, previously cached FAQ topics remain readable offline.`,
      },
    ],
  },
  {
    id: "phan_biet_giong_va_tinh_huong",
    labelVi: "Giống nhãn & vườn thực tế",
    labelEn: "Varieties & setups",
    dimsA: [
      { vi: "nhãn xuồng cơm vàng", en: "Xuong Com Vang longan" },
      { vi: "nhãn tiêu da bò", en: "Tieu Da Bo longan" },
      { vi: "nhãn E-đo", en: "Ido (E-do) longan" },
      { vi: "nhãn lồng Hưng Yên", en: "Hung Yen longan" },
      { vi: "nhãn đường phèn", en: "rock-sugar longan" },
      { vi: "nhãn tím trồng kiểng", en: "purple ornamental longan" },
      { vi: "cây nhãn trồng chậu trên sân thượng", en: "potted rooftop longan" },
      { vi: "cây nhãn già trên 15 năm tuổi", en: "mature longan over 15 years old" },
      { vi: "vườn nhãn tơ dưới 3 năm tuổi", en: "young longan under 3 years old" },
      { vi: "vườn trồng xen canh nhãn với cây khác", en: "intercropped longan orchard" },
    ],
    dimsB: [
      { vi: "ở đồng bằng sông Cửu Long", en: "in the Mekong Delta" },
      { vi: "ở vùng Đông Nam Bộ", en: "in Southeastern Vietnam" },
      { vi: "ở vùng đồng bằng Bắc Bộ", en: "in Northern Vietnam" },
      { vi: "trên vùng đất ven sông dễ ẩm", en: "on damp riverside soil" },
      { vi: "trên vùng đất đồi thoát nước tốt", en: "on well-drained hillside soil" },
      { vi: "ở hộ gia đình trồng vài cây ăn trái", en: "in a small home garden" },
      { vi: "ở vùng có gió mùa thay đổi rõ rệt", en: "in a region with strong seasonal wind shifts" },
      { vi: "gần khu vực đô thị nhiều ánh nắng phản xạ", en: "near a sunny urban courtyard" },
      { vi: "ở vườn lớn chia nhiều lô giống khác nhau", en: "in a large multi-variety orchard" },
      { vi: "trong khu vực thử nghiệm canh tác an toàn", en: "in a safe-farming demonstration block" },
    ],
    dimsC: [
      {
        qVi: (a, b) => `Khi theo dõi bệnh chổi rồng trên ${a} ${b}, có cần để ý đặc điểm lá riêng không?`,
        qEn: (a, b) => `When scouting witches' broom on ${a} ${b}, are leaf traits slightly different?`,
        aVi: (a, b) => `Mỗi giống như ${a.vi} có màu lá non, độ rộng phiến lá và độ bóng hơi khác nhau. Vì vậy bạn hãy luôn so sánh cành nghi ngờ với một cành khỏe của chính cây đó hoặc cùng giống ngay bên cạnh.`,
        aEn: (a, b) => `Varieties like ${a.en} differ slightly in young leaf tint, width, and gloss. Always compare a suspect shoot against a healthy shoot from the same tree or same variety right beside it.`,
      },
      {
        qVi: (a, b) => `Nên theo dõi cơi đọt non của ${a} ${b} như thế nào cho hiệu quả?`,
        qEn: (a, b) => `How should I monitor new flushes on ${a} ${b}?`,
        aVi: (a, b) => `Bạn tập trung quan sát kỹ các đầu chồi non hướng sáng và mặt dưới lá non ngay khi cơi mới nhú. Chụp 1 ảnh chuẩn lúc mới ra lá giúp bạn phát hiện rất nhanh nếu đợt sau bất thường.`,
        aEn: (a, b) => `Focus on sunlit shoot tips and leaf undersides as soon as a new flush opens. Taking one baseline photo helps spot unusual changes immediately on future flushes.`,
      },
      {
        qVi: (a, b) => `Với ${a} ${b}, bao lâu chụp ảnh kiểm tra lại một lần là hợp lý?`,
        qEn: (a, b) => `For ${a} ${b}, how often should I retake screening photos?`,
        aVi: (a, b) => `Nếu cây khỏe bình thường, bạn chỉ cần soi mắt mỗi tuần và chụp lưu mỗi đợt đọt mới. Nếu đã có cành nghi ngờ, hãy chụp lại đúng vị trí đó mỗi 7–14 ngày để xem diễn biến.`,
        aEn: (a, b) => `On healthy trees, weekly visual checks plus one photo per new flush are plenty. On flagged branches, retake from the same angle every 7–14 days to compare progression.`,
      },
      {
        qVi: (a, b) => `Lưu ý tỉa tán phòng bệnh cho ${a} ${b} có điểm nào đặc biệt?`,
        qEn: (a, b) => `What canopy pruning habit helps prevent issues on ${a} ${b}?`,
        aVi: (a, b) => `Bạn giữ tán mở vừa phải để nắng gió lọt đều, không để cành giao quá dày tạo ẩm lâu ngày và nhớ vệ sinh kéo/dao sạch giữa các cây khi thực hiện tỉa cành.`,
        aEn: (a, b) => `Keep canopies moderately open so light and air circulate, prevent dense damp interlocking limbs, and clean pruning tools between trees.`,
      },
      {
        qVi: (a, b) => `Khi nào người chăm ${a} ${b} nên nhờ người có kinh nghiệm xem trực tiếp?`,
        qEn: (a, b) => `When should growers with ${a} ${b} invite an expert to inspect in person?`,
        aVi: (a, b) => `Bạn nên gọi chuyên môn khi phát hiện chồi non xoăn tụ chùm lặp lại trên nhiều nhánh, có dấu hiệu giống nhau ở cây kế bên hoặc kết quả sàng lọc qua ảnh báo chưa chắc chắn nhiều lần liên tiếp.`,
        aEn: (a, b) => `Call an expert when curled, bunched shoots repeat across several branches, appear on neighboring trees, or repeatedly produce uncertain photo screenings.`,
      },
      {
        qVi: (a, b) => `Có nên dùng chung một bộ ảnh mẫu lá khỏe cho ${a} ${b} và giống khác không?`,
        qEn: (a, b) => `Should I use the exact same healthy leaf reference for ${a} ${b} and other varieties?`,
        aVi: (a, b) => `Tôi gợi ý bạn lưu riêng ảnh chuẩn cho ${a.vi} vì độ bóng, màu xanh và cỡ lá non có thể khác đôi chút so với giống khác. Có ảnh chuẩn riêng giúp việc đối chiếu bằng mắt chính xác hơn.`,
        aEn: (a, b) => `Keep a separate healthy reference photo for ${a.en} since leaf gloss, tint, and blade size vary slightly across varieties. Variety-specific comparisons are much sharper.`,
      },
      {
        qVi: (a, b) => `Khi ghép hoặc trồng dặm ${a} ${b}, cần kiểm tra kỹ điều gì nhất?`,
        qEn: (a, b) => `When grafting or interplanting ${a} ${b}, what should I check first?`,
        aVi: (a, b) => `Hãy chọn nguồn cây giống/mắt ghép khỏe mạnh, rõ xuất xứ và giữ riêng theo dõi ít nhất vài tuần trước khi đưa sát vào khu vực cây đang ổn định.`,
        aEn: (a, b) => `Verify clean, traceable sapling or scion sources and monitor newcomers separately for a few weeks before placing them beside established trees.`,
      },
      {
        qVi: (a, b) => `Cây ${a} ${b} có dễ bị nhầm màu lá non do nắng gió không?`,
        qEn: (a, b) => `Can ${a} ${b} show confusing young-leaf colors from sun or wind?`,
        aVi: (a, b) => `Có thể bạn nhé. Một số giống khi mới nhú đọt gặp nắng gắt hoặc chuyển mùa sẽ hơi ngả vàng xanh nhẹ; điều quan trọng là xem thêm lá có xoăn cứng hay tụ chùm dày dạng bó chổi hay không.`,
        aEn: (a, b) => `Yes, fresh flushes can briefly tint paler under harsh sun or seasonal shifts. Focus on whether leaves also curl stiffly or bunch tightly like a broom.`,
      },
      {
        qVi: (a, b) => `Giai đoạn nào trong năm nên chú ý đặc biệt tới ${a} ${b}?`,
        qEn: (a, b) => `Which season calls for closest scouting on ${a} ${b}?`,
        aVi: (a, b) => `Quan trọng nhất là mọi đợt bật cơi đọt non, giai đoạn trước làm bông và các tuần chuyển mùa mưa – nắng. Soi sớm trong những mốc đó giúp bạn xử lý chủ động hơn nhiều.`,
        aEn: (a, b) => `Focus closely during every new leaf flush, ahead of flowering induction, and across dry-to-rainy shifts. Scouting at those moments catches issues early.`,
      },
      {
        qVi: (a, b) => `Khi gửi ảnh ${a} ${b} lên Nhãn Xanh, tôi có cần ghi rõ tên giống không?`,
        qEn: (a, b) => `When sending a photo of ${a} ${b} to Nhãn Xanh, should I mention the variety?`,
        aVi: (a, b) => `Rất hữu ích! Bạn gõ thêm tên giống và tuổi cây bên khung Trò chuyện giúp tôi diễn đạt khuyến nghị sát thực tế với đặc điểm ${a.vi} hơn.`,
        aEn: (a, b) => `That helps a lot! Mentioning the variety and tree age in Chat lets me tailor guidance more closely to ${a.en}.`,
      },
    ],
  },
];

// Safety & tone assertions directly during build.
const FORBIDDEN_PATTERNS = [
  { re: /bà con/i, label: "forbidden pronoun 'bà con'" },
  { re: /khuyên(?!\s|$)/i, label: "typo 'khuyên'" },
  { re: /\bkhuyên\b/i, label: "typo 'khuyên'" },
];

fs.rmSync(OUTPUT_DIR, { recursive: true, force: true });
fs.mkdirSync(OUTPUT_DIR, { recursive: true });

const seenIds = new Set();
const seenVi = new Set();
const seenEn = new Set();
const indexCategories = [];
let globalCounter = 1;
let totalBytes = 0;

for (const cat of CATEGORIES) {
  const shardItems = [];
  for (const dimA of cat.dimsA) {
    for (const dimB of cat.dimsB) {
      for (const dimC of cat.dimsC) {
        const qVi = dimC.qVi(dimA.vi, dimB.vi);
        const qEn = dimC.qEn(dimA.en, dimB.en);
        const aVi = dimC.aVi(dimA, dimB);
        const aEn = dimC.aEn(dimA, dimB);

        if (seenVi.has(qVi)) {
          throw new Error(`Duplicate VI question: ${qVi}`);
        }
        if (seenEn.has(qEn)) {
          throw new Error(`Duplicate EN question: ${qEn}`);
        }
        for (const check of FORBIDDEN_PATTERNS) {
          if (check.re.test(qVi) || check.re.test(aVi)) {
            throw new Error(`Tone check failed (${check.label}) in [${cat.id}]: ${qVi} | ${aVi}`);
          }
        }

        const id = `q-${String(globalCounter).padStart(5, "0")}`;
        if (seenIds.has(id)) {
          throw new Error(`Duplicate ID: ${id}`);
        }
        seenIds.add(id);
        seenVi.add(qVi);
        seenEn.add(qEn);
        globalCounter += 1;

        shardItems.push({
          id,
          c: cat.id,
          qVi,
          qEn,
          aVi,
          aEn,
          kw: makeKeywords([cat.labelVi, cat.labelEn, dimA.vi, dimA.en, dimB.vi, dimB.en]),
        });
      }
    }
  }

  if (shardItems.length !== 1000) {
    throw new Error(`Category ${cat.id} expected 1000 items, got ${shardItems.length}`);
  }

  const fileName = `${cat.id}.json`;
  const shardPath = path.join(OUTPUT_DIR, fileName);
  const shardPayload = {
    version: "2.0.0",
    categoryId: cat.id,
    total: shardItems.length,
    items: shardItems,
  };
  fs.writeFileSync(shardPath, JSON.stringify(shardPayload), "utf8");
  const size = fs.statSync(shardPath).size;
  totalBytes += size;

  indexCategories.push({
    id: cat.id,
    labelVi: cat.labelVi,
    labelEn: cat.labelEn,
    count: shardItems.length,
    file: `/data/faq_10000/${fileName}`,
  });
  console.log(`  - ${fileName}: ${shardItems.length} items (${(size / 1024).toFixed(0)} KB raw)`);
}

const totalCount = globalCounter - 1;
if (totalCount !== 10000) {
  throw new Error(`Expected 10000 total items, got ${totalCount}`);
}

const indexPayload = {
  version: "2.0.0",
  total: totalCount,
  categories: indexCategories,
};
const indexPath = path.join(OUTPUT_DIR, "index.json");
fs.writeFileSync(indexPath, JSON.stringify(indexPayload), "utf8");
console.log(
  `Generated ${totalCount} unique bilingual Q&A items across ${indexCategories.length} shards -> ${OUTPUT_DIR} (${(
    totalBytes /
    1024 /
    1024
  ).toFixed(2)} MB total raw)`
);
