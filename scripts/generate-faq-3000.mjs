import fs from "node:fs";
import path from "node:path";

const OUTPUT_PATH = path.resolve("public/data/faq_3000.json");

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
    "for", "the", "and", "with", "when", "how", "what", "are", "should",
    "from", "that", "this", "can", "into", "about", "does", "will", "longan",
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
      { vi: "cuống hoa hoặc chùm đọt biến dạng xoắn", en: "flower stalks or shoot clusters twisting out of shape", tipVi: "chụp riêng cận cảnh phần biến dạng cùng ánh sáng tự nhiên", tipEn: "take a clear close-up of the distorted tip in natural daylight" },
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
    ],
    dimsC: [
      {
        qVi: (a, b) => `Thấy ${a} ${b} thì có phải dấu hiệu sớm của bệnh chổi rồng không?`,
        qEn: (a, b) => `Could ${a} ${b} be an early sign of witches' broom?`,
        aVi: (a, b) => `Hiện tượng ${a.vi} ${b.vi} cần được theo dõi kỹ như một dấu hiệu nghi ngờ ban đầu, chưa thể khẳng định ngay. Bạn nên ${a.tipVi}, chụp 1 ảnh cận cảnh và 1 ảnh cả chùm chồi để sàng lọc trên Nhãn Xanh; nếu thấy lặp lại ở nhiều đầu cành thì báo cán bộ khuyến nông kiểm tra trực tiếp.`,
        aEn: (a, b) => `Seeing ${a.en} ${b.en} warrants close observation as a possible early sign, though visual checks alone cannot confirm witches' broom. Please ${a.tipEn}, take one close-up and one cluster photo for screening in Nhãn Xanh, and ask a local extension officer to inspect if it repeats across multiple tips.`,
      },
      {
        qVi: (a, b) => `Làm sao phân biệt ${a} ${b} do chổi rồng với do thiếu dinh dưỡng hoặc thời tiết?`,
        qEn: (a, b) => `How can I tell ${a} ${b} apart from nutrient stress or weather issues?`,
        aVi: (a, b) => `Thiếu chất hay sốc thời tiết thường ảnh hưởng khá đều trên nhiều cành hoặc cả tán, trong khi nghi chổi rồng hay khu trú thành từng chùm chồi xoăn rõ rệt. Hãy ${a.tipVi}, đối chiếu thêm 4 câu hỏi xác nhận trong ứng dụng trước khi quyết định xử lý.`,
        aEn: (a, b) => `Nutrient or weather stress tends to affect much of the canopy evenly, whereas suspected witches' broom often clusters on specific distorted shoot tips. Please ${a.tipEn} and answer the 4 quick confirmation questions inside the app before deciding on any action.`,
      },
      {
        qVi: (a, b) => `Nếu gặp ${a} ${b} thì tôi có nên chụp gửi vào Nhãn Xanh kiểm tra ngay không?`,
        qEn: (a, b) => `Should I upload a photo of ${a} ${b} to Nhãn Xanh right away?`,
        aVi: (a, b) => `Có nên chụp ngay để lưu mốc theo dõi ban đầu. Bạn hãy đứng xuôi nắng, giữ máy ổn định để lấy rõ phần ${a.vi} và ${a.tipVi}. Kết quả ứng dụng chỉ là sàng lọc sớm, giúp bạn trao đổi rõ ràng hơn với cán bộ khuyến nông.`,
        aEn: (a, b) => `Yes, taking a photo now gives you a baseline record. Stand with sunlight behind you so ${a.en} stays sharp, and ${a.tipEn}. App results are initial screening only and help you share clearer evidence with extension staff.`,
      },
      {
        qVi: (a, b) => `Tình trạng ${a} ${b} mới xuất hiện trên 1 cành thì có đáng lo không?`,
        qEn: (a, b) => `If ${a} ${b} appears on just one branch, how concerned should I be?`,
        aVi: (a, b) => `Mới ở một cành thì chưa cần hoảng nhưng không nên bỏ qua. Bạn hãy đánh dấu cành đó, ${a.tipVi} và kiểm tra thêm các cành lân cận cũng như cây kế bên trong vòng 7–14 ngày. Tuyệt đối chưa tự ý phun thuốc hóa học theo truyền miệng.`,
        aEn: (a, b) => `A single affected branch is not a reason to panic, but it should not be ignored. Mark the branch, ${a.tipEn}, and inspect neighboring branches and trees over the next 7–14 days. Avoid applying unverified chemical doses.`,
      },
      {
        qVi: (a, b) => `Khi thấy ${a} ${b}, tôi cần kiểm tra thêm bộ phận nào của cây nhãn?`,
        qEn: (a, b) => `When noticing ${a} ${b}, which other parts of the longan tree should I inspect?`,
        aVi: (a, b) => `Ngoài chỗ ${a.vi}, hãy xem thêm mặt dưới lá non, các chồi nách xung quanh, đỉnh tán phía đón gió và các cây giống vừa mới trồng gần đó. Kết hợp thêm việc ${a.tipVi} sẽ giúp bạn mô tả chính xác hơn khi hỏi cán bộ kỹ thuật.`,
        aEn: (a, b) => `Beyond ${a.en}, check the undersides of young leaves, nearby axillary buds, wind-facing canopy tips, and any recently planted saplings nearby. Also ${a.tipEn} so you can brief an agricultural officer clearly.`,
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
    ],
    dimsC: [
      {
        qVi: (a, b) => `Liệu ${a} ${b} có làm bệnh chổi rồng lây lan nhanh không?`,
        qEn: (a, b) => `Can ${a} ${b} speed up the spread of witches' broom?`,
        aVi: (a, b) => `Trong thực tế canh tác, ${a.vi} là yếu tố nguy cơ đáng chú ý ${b.vi}. Dù tốc độ lây phụ thuộc thời tiết và mật độ tán, bạn vẫn nên chủ động vệ sinh dụng cụ, theo dõi chồi non thường xuyên và hỏi cán bộ khuyến nông khi thấy nhiều chồi cùng biến dạng.`,
        aEn: (a, b) => `In orchard management, ${a.en} is a recognized risk factor ${b.en}. Actual spread speed depends on weather and canopy density, so keep tools clean, inspect young flushes regularly, and consult extension staff if multiple shoots deform together.`,
      },
      {
        qVi: (a, b) => `Làm sao giảm rủi ro từ ${a} ${b}?`,
        qEn: (a, b) => `How can I lower the risk linked to ${a} ${b}?`,
        aVi: (a, b) => `Để giảm nguy cơ từ ${a.vi} ${b.vi}, hãy giữ vườn thông thoáng, tách riêng khu vực cây nghi ngờ bằng dấu dây màu, không chuyển cành cắt qua vùng cây khỏe và ghi chép lại ngày kiểm tra. Khi nghi ngờ rõ, nhờ cán bộ chuyên môn hướng dẫn biện pháp an toàn.`,
        aEn: (a, b) => `To reduce risk from ${a.en} ${b.en}, maintain airy canopies, mark suspect trees with colored tape, avoid moving pruned material through healthy blocks, and keep simple inspection dates. Ask local experts for safe follow-up steps if symptoms persist.`,
      },
      {
        qVi: (a, b) => `Dấu hiệu nào cho thấy ${a} ${b} đang làm vấn đề lan rộng sang cây bên cạnh?`,
        qEn: (a, b) => `What signs show ${a} ${b} may be spreading the issue to nearby trees?`,
        aVi: (a, b) => `Nếu các cây đứng gần nhau hoặc nằm dọc hướng gió lần lượt xuất hiện đọt non nhỏ, xoăn và tụ chùm giống nhau, đó là tín hiệu cần cảnh giác cao liên quan tới ${a.vi}. Bạn nên chụp ảnh từng cây và đánh số thứ tự để cán bộ khuyến nông dễ đối chiếu.`,
        aEn: (a, b) => `If adjacent or downwind trees begin showing the same small, curled, bunched young shoots, take that seriously—especially with ${a.en}. Photograph and number each affected tree so an extension officer can compare them easily.`,
      },
      {
        qVi: (a, b) => `Tại sao ${a} ${b} lại dễ bị bà con bỏ sót khi phòng bệnh?`,
        qEn: (a, b) => `Why is ${a} ${b} often overlooked during orchard prevention?`,
        aVi: (a, b) => `Vì ${a.vi} thường không tạo triệu chứng rõ ngay trong ngày đầu nên dễ bị xem nhẹ ${b.vi}. Duy trì thói quen thăm vườn ngắn mỗi tuần một lần và kiểm tra mặt dưới lá non sẽ giúp phát hiện sớm hơn rất nhiều.`,
        aEn: (a, b) => `Because ${a.en} rarely produces obvious symptoms on day one, it is easy to miss ${b.en}. A brief weekly walk checking young shoots and leaf undersides helps catch problems far earlier.`,
      },
      {
        qVi: (a, b) => `Khi đã nghi có nguy cơ từ ${a} ${b}, thời điểm nào cần theo dõi sát nhất?`,
        qEn: (a, b) => `With risk from ${a} ${b}, when is monitoring most critical?`,
        aVi: (a, b) => `Giai đoạn nhạy cảm nhất là khi cây vừa nhú cơi đọt non, sau các đợt mưa ẩm kéo dài hoặc sau khi cắt tỉa tạo tán. Lúc đó nên soi kỹ các đầu chồi và lưu lại ảnh để dễ so sánh tiến triển.`,
        aEn: (a, b) => `The most sensitive periods are right as new leaf flushes emerge, after prolonged damp weather, and shortly after pruning. Inspect shoot tips carefully and save photos to compare changes week by week.`,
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
    ],
    dimsC: [
      {
        qVi: (a, b) => `Khi ${a} ${b}, tôi nên làm bước nào trước cho an toàn?`,
        qEn: (a, b) => `When ${a} ${b}, what is the safest first step?`,
        aVi: (a, b) => `Bước đầu tiên là đánh dấu cây bằng dây màu dễ nhìn, chụp ảnh rõ nét để lưu lại và tạm thời tách dụng cụ cắt tỉa nếu cần kiểm tra. Vì triệu chứng có thể nhầm với sâu bệnh khác, hãy hỏi ý kiến cán bộ khuyến nông trước khi cắt bỏ diện rộng hoặc phun bất kỳ loại thuốc nào.`,
        aEn: (a, b) => `Start by tagging the tree with bright tape, taking clear photos for your record, and keeping pruning tools separate. Because symptoms can resemble other issues, consult a local agricultural officer before heavy pruning or applying any treatment.`,
      },
      {
        qVi: (a, b) => `Nên đánh dấu và ghi nhớ thế nào khi ${a} ${b}?`,
        qEn: (a, b) => `How should I tag and track the tree when ${a} ${b}?`,
        aVi: (a, b) => `Bạn có thể buộc dây vải mềm ở nhánh dễ thấy, ghi ngắn ngày phát hiện và số hàng/cột cây trên sổ tay hoặc điện thoại. Sau 7–14 ngày chụp lại đúng góc đó để xem đọt mới ra có cải thiện hay tiếp tục xoăn.`,
        aEn: (a, b) => `Tie a soft colored ribbon on a visible limb and jot down the date and row/tree position on paper or your phone. Take a repeat photo from the same angle after 7–14 days to track whether new growth improves.`,
      },
      {
        qVi: (a, b) => `Sau khi thu gom cành lá nghi bệnh trong tình huống ${a} ${b}, xử lý sao cho sạch?`,
        qEn: (a, b) => `After gathering suspect twigs during ${a} ${b}, how should I dispose of them safely?`,
        aVi: (a, b) => `Không vứt cành nghi bệnh xuống mương nước hay trộn thẳng vào đống phân ủ gần vườn nhãn. Nên gom gọn vào bao kín, để riêng xa khu cây khỏe và làm theo hướng dẫn tiêu hủy an toàn của cán bộ bảo vệ thực vật địa phương.`,
        aEn: (a, b) => `Do not toss suspect twigs into irrigation canals or straight into compost near healthy longan trees. Bag them cleanly away from healthy blocks and follow disposal guidance from local plant protection staff.`,
      },
      {
        qVi: (a, b) => `Dụng cụ cắt tỉa cần vệ sinh ra sao khi ${a} ${b}?`,
        qEn: (a, b) => `How should pruning tools be cleaned when ${a} ${b}?`,
        aVi: (a, b) => `Hãy rửa sạch nhựa và lá bám trên kéo/dao, lau khử khuẩn kỹ trước khi chuyển sang cắt cây khác và tốt nhất dùng riêng một bộ cho khu vực cây nghi ngờ. Thói quen nhỏ này giúp hạn chế lây lan chéo trong vườn.`,
        aEn: (a, b) => `Rinse sap and debris off shears or knives, sanitize them thoroughly before moving to another tree, and ideally dedicate a separate set for suspect areas. This simple habit cuts cross-contamination.`,
      },
      {
        qVi: (a, b) => `Trường hợp ${a} ${b} có cần gọi cán bộ khuyến nông đến xem sớm không?`,
        qEn: (a, b) => `In the case of ${a} ${b}, should I call an extension officer early?`,
        aVi: (a, b) => `Rất nên báo sớm nếu biểu hiện lặp lại trên nhiều chồi hoặc đã lan sang cây kế bên. Đưa kèm ảnh chụp rõ và ngày phát hiện sẽ giúp cán bộ khuyến nông đánh giá nhanh hơn và hướng dẫn xử lý đúng quy định địa phương.`,
        aEn: (a, b) => `Calling early is strongly recommended if symptoms repeat across shoots or spread to nearby trees. Sharing clear photos and first-seen dates helps extension officers assess faster and give locally approved advice.`,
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
      { vi: "trao đổi thông tin với bà con trong tổ hợp tác", en: "sharing sightings within the local growers group" },
    ],
    dimsB: [
      { vi: "mỗi tuần một lần", en: "once every week" },
      { vi: "mỗi đợt cây ra cơi đọt mới", en: "during every fresh leaf flush" },
      { vi: "vào đầu mùa mưa", en: "at the beginning of the rainy season" },
      { vi: "vào giữa mùa nắng", en: "during the mid-dry season" },
      { vi: "ngay sau mỗi vụ thu hoạch", en: "right after each harvest" },
      { vi: "trước khi vào mùa làm bông", en: "before the flowering season" },
    ],
    dimsC: [
      {
        qVi: (a, b) => `Thực hiện việc ${a} ${b} thế nào cho gọn và đỡ tốn công?`,
        qEn: (a, b) => `How can I carry out ${a} ${b} efficiently without extra labor?`,
        aVi: (a, b) => `Bạn nên chia vườn thành từng ô nhỏ theo hàng, mỗi lần làm gọn một khu để dễ kiểm soát và không bỏ sót. Kết hợp việc ${a.vi} với buổi đi kiểm tra đọt non định kỳ sẽ tiết kiệm đáng kể thời gian mà vẫn giữ vườn sạch khỏe.`,
        aEn: (a, b) => `Divide your orchard into small blocks by row so each session stays manageable and nothing is missed. Pairing ${a.en} with your routine flush inspection saves effort while keeping trees resilient.`,
      },
      {
        qVi: (a, b) => `Việc ${a} ${b} giúp ích gì cho phòng ngừa bệnh chổi rồng?`,
        qEn: (a, b) => `How does ${a} ${b} help lower witches' broom risk?`,
        aVi: (a, b) => `Duy trì ${a.vi} ${b.vi} giúp tán nhãn thông thoáng, cây khỏe hơn, hạn chế nơi trú ẩn cho nhện và sâu hại đồng thời giúp bà con phát hiện sớm chồi biến dạng ngay từ đầu.`,
        aEn: (a, b) => `Keeping up with ${a.en} ${b.en} improves canopy health and airflow, limits shelter for mites and pests, and makes unusual shoot deformations much easier to spot early.`,
      },
      {
        qVi: (a, b) => `Lỗi nào bà con hay gặp khi làm ${a} ${b}?`,
        qEn: (a, b) => `What common mistake happens during ${a} ${b}?`,
        aVi: (a, b) => `Sai lầm thường gặp là làm qua loa lúc bận rộn, không vệ sinh dụng cụ giữa các cây hoặc bỏ qua các đầu cành cao khuất ánh sáng. Chỉ cần chú ý đều tay và kiểm tra kỹ vài cây đại diện mỗi hàng là hiệu quả tăng rõ.`,
        aEn: (a, b) => `Common slip-ups include rushing through rows, skipping tool sanitation between trees, and ignoring high shaded tips. Steady checks across representative trees in every row make a big difference.`,
      },
      {
        qVi: (a, b) => `Dấu hiệu nào cho thấy việc ${a} ${b} đang đi đúng hướng?`,
        qEn: (a, b) => `What signs show ${a} ${b} is working well?`,
        aVi: (a, b) => `Cơi đọt non bật lên đều, phiến lá xanh mượt và mở thẳng, không tụ chùm xoăn bất thường; bên trong tán sáng thoáng và khô ráo nhanh sau cơn mưa. Đó là nền tảng tốt để vườn nhãn bền cây.`,
        aEn: (a, b) => `New flushes emerge evenly with smooth, open green leaves and no abnormal bunching, while inner canopies dry quickly after rain. Those are strong signs of healthy orchard balance.`,
      },
      {
        qVi: (a, b) => `Ai có thể hỗ trợ tôi lên kế hoạch ${a} ${b} bài bản hơn?`,
        qEn: (a, b) => `Who can help plan ${a} ${b} more systematically?`,
        aVi: (a, b) => `Bạn có thể trao đổi cùng cán bộ khuyến nông xã/huyện, tổ hợp tác trồng nhãn địa phương hoặc trạm bảo vệ thực vật để cập nhật quy trình phù hợp với thời tiết và giống nhãn của vùng mình.`,
        aEn: (a, b) => `Local agricultural extension officers, grower cooperatives, or plant protection stations can tailor schedules to your region's weather patterns and longan varieties.`,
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
    ],
    dimsC: [
      {
        qVi: (a, b) => `Việc ${a} ${b} cần lưu ý điều gì quan trọng nhất?`,
        qEn: (a, b) => `What matters most for ${a} ${b}?`,
        aVi: (a, b) => `Nguyên tắc quan trọng là giữ sức cây ổn định, tránh để cây bị sốc khô đột ngột hay úng kéo dài ${b.vi}. Thực hiện ${a.vi} vừa phải theo quan sát thực tế đất và tán lá sẽ giúp cây ra đọt khỏe hơn.`,
        aEn: (a, b) => `Focus on keeping tree vigor steady—avoid sudden drought stress or prolonged waterlogging ${b.en}. Adjust ${a.en} based on actual soil and canopy conditions for healthier shoots.`,
      },
      {
        qVi: (a, b) => `Sai lầm nào trong việc ${a} ${b} dễ làm lá non suy yếu?`,
        qEn: (a, b) => `What mistake in ${a} ${b} can weaken young foliage?`,
        aVi: (a, b) => `Làm quá tay hoặc thay đổi đột ngột (tưới quá sũng, lạm dụng phân đạm hoặc để gốc bí ẩm lâu ngày) đều khiến đọt non yếu mềm và dễ bị sâu bệnh tấn công. Hãy điều chỉnh từng bước và hỏi kỹ thuật viên địa phương nếu chưa chắc.`,
        aEn: (a, b) => `Overdoing things suddenly—such as heavy overwatering or excess nitrogen—can produce soft, vulnerable flushes. Make gradual adjustments and check with local advisors when unsure.`,
      },
      {
        qVi: (a, b) => `Cách ${a} ${b} có liên quan gì tới nguy cơ chổi rồng không?`,
        qEn: (a, b) => `How does ${a} ${b} relate to witches' broom risk?`,
        aVi: (a, b) => `Chăm sóc tốt không tự thay thế phòng bệnh nhưng giúp cây nhãn đủ sức đề kháng và tránh tạo tán ẩm rậm thuận lợi cho nhện, côn trùng phát sinh. Nếu có đọt non biến dạng vẫn phải kiểm tra riêng và không bỏ qua.`,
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
        aVi: (a, b) => `Hãy hỏi cán bộ kỹ thuật ngay khi thấy nhiều cây đồng loạt chững đọt, vàng lá không rõ lý do hoặc xuất hiện chồi xoăn bất thường trên hơn vài nhánh. Không nên tự ý phối trộn nhiều loại chế phẩm cùng lúc.`,
        aEn: (a, b) => `Consult an advisor whenever multiple trees stall together, yellow unexpectedly, or show curled shoot clusters across several branches. Avoid mixing multiple products without guidance.`,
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
    ],
    dimsC: [
      {
        qVi: (a, b) => `Khi gặp ${a} ${b}, lá và chồi nhãn thường chịu ảnh hưởng ra sao?`,
        qEn: (a, b) => `How does ${a} ${b} typically affect longan leaves and shoots?`,
        aVi: (a, b) => `Thời tiết ${a.vi} có thể làm lá non tạm thời cụp, cháy mép, kém xanh hoặc chậm vươn đọt ${b.vi}. Đây là phản ứng tự nhiên khi cây bị căng thẳng thời tiết, nhưng bạn vẫn nên kiểm tra kỹ xem có chồi xoăn tụ chùm bất thường kèm theo không.`,
        aEn: (a, b) => `Conditions like ${a.en} can temporarily droop, scorch, pale, or slow young shoots ${b.en}. That is often normal weather stress, though you should still check carefully for tight curled shoot clusters.`,
      },
      {
        qVi: (a, b) => `Liệu ${a} ${b} có tạo biểu hiện dễ nhầm với bệnh chổi rồng không?`,
        qEn: (a, b) => `Can ${a} ${b} cause symptoms mistaken for witches' broom?`,
        aVi: (a, b) => `Có thể gây nhầm lẫn tạm thời, nhất là khi lá non xoăn nhẹ hoặc đổi màu sau đợt nắng gắt hay mưa lạnh. Khác biệt chính là sau khi thời tiết dịu lại, lá do sốc thời tiết thường hồi dần và không tụ thành chùm dạng bó chổi dày.`,
        aEn: (a, b) => `Yes, temporary leaf curl or discoloration from extreme heat or chilly rain can look misleading. Weather-stressed leaves generally settle once conditions stabilize, unlike persistent broom-like clusters.`,
      },
      {
        qVi: (a, b) => `Trong điều kiện ${a} ${b}, nên đi thăm vườn vào lúc nào là tốt nhất?`,
        qEn: (a, b) => `During ${a} ${b}, what is the best time of day to inspect the orchard?`,
        aVi: (a, b) => `Tốt nhất là vào buổi sáng khi trời đã ráo sương hoặc cuối chiều dịu nắng. Tránh đi kiểm tra hoặc cắt tỉa khi lá còn ướt đẫm để hạn chế vô tình làm lây bẩn qua tay áo và dụng cụ.`,
        aEn: (a, b) => `Inspect in the late morning once dew dries or in the late afternoon when light softens. Avoid pruning while foliage is soaking wet to reduce accidental spread on hands and tools.`,
      },
      {
        qVi: (a, b) => `Chụp ảnh sàng lọc lúc ${a} ${b} cần chú ý mẹo gì?`,
        qEn: (a, b) => `What photo tips help during ${a} ${b}?`,
        aVi: (a, b) => `Nên lau bớt giọt nước hoặc chờ lá ráo, che bóng nhẹ nếu nắng gắt gây chói lóa, giữ chặt tay tránh gió rung làm nhòe ảnh. Một tấm ảnh rõ nét sẽ giúp ứng dụng đánh giá chính xác hơn rất nhiều.`,
        aEn: (a, b) => `Wait for heavy droplets to dry, shield harsh glare if sunny, and steady your hands against wind blur. A sharp daylight photo noticeably improves screening reliability.`,
      },
      {
        qVi: (a, b) => `Sau đợt ${a} ${b}, cần theo dõi lại cây trong bao lâu?`,
        qEn: (a, b) => `After ${a} ${b}, how long should I keep monitoring affected shoots?`,
        aVi: (a, b) => `Nên kiểm tra lại sau 5–7 ngày và chụp lại cùng một cành sau 2 tuần. Nếu phần đọt mới vẫn nhỏ, xoăn và tụ chùm dày khi thời tiết đã ổn định, hãy trao đổi ngay với cán bộ khuyến nông địa phương.`,
        aEn: (a, b) => `Recheck after 5–7 days and photograph the same shoot again after 2 weeks. If new growth stays small, curled, and tightly bunched once weather normalizes, contact a local extension officer.`,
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
    ],
    dimsC: [
      {
        qVi: (a, b) => `Tại sao gặp tình huống ${a} ${b} thì ứng dụng dễ báo chưa chắc chắn?`,
        qEn: (a, b) => `Why does ${a} ${b} often lead to an uncertain result?`,
        aVi: (a, b) => `Khi gặp ${a.vi} ${b.vi}, các đường gân lá và hình dạng chồi non bị che khuất nên AI không thể đánh giá tự tin. Thay vì đoán mò, Nhãn Xanh sẽ hạ độ tin cậy và mời bạn chụp lại hoặc trả lời 4 câu hỏi xác nhận nhanh.`,
        aEn: (a, b) => `With ${a.en} ${b.en}, leaf veins and shoot shapes are obscured, so screening cannot be confident. Rather than guessing, Nhãn Xanh lowers confidence and suggests a retake or the 4 quick confirmation questions.`,
      },
      {
        qVi: (a, b) => `Mẹo khắc phục nhanh khi bị ${a} ${b} là gì?`,
        qEn: (a, b) => `What is a quick fix for ${a} ${b}?`,
        aVi: (a, b) => `Hãy đứng quay lưng về phía nắng, đưa camera cách lá khoảng 20–30 cm, chạm màn hình để lấy nét vào đúng chồi lá nhãn và giữ yên tay 1 giây rồi bấm chụp. Bỏ qua các vật thể không liên quan xung quanh.`,
        aEn: (a, b) => `Stand with sunlight behind you, hold the phone 20–30 cm from the shoot, tap to focus on the leaf, and steady for one second before shooting. Keep unrelated clutter out of the frame.`,
      },
      {
        qVi: (a, b) => `Trong trường hợp ${a} ${b}, tôi nên chụp thêm mấy tấm ảnh?`,
        qEn: (a, b) => `For ${a} ${b}, how many extra photos should I take?`,
        aVi: (a, b) => `Thường chỉ cần 2 tấm rõ nét: 1 tấm cận cảnh lá/chồi nghi ngờ nhất và 1 tấm lùi lại một chút để thấy cả nhánh xung quanh. Bạn có thể gửi từng tấm để đối chiếu dễ dàng.`,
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
        aVi: (a, b) => `Rất nên trả lời! Bốn câu hỏi ngắn về hình dáng lá, độ tụ chùm và tình trạng xung quanh giúp bổ sung thông tin thực địa mà ảnh chụp còn thiếu, từ đó gợi ý bước kiểm tra tiếp theo sát hơn.`,
        aEn: (a, b) => `Yes, definitely! Those 4 short questions add real-world symptom context that a single photo can miss, giving more practical next-step guidance.`,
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
    ],
    dimsC: [
      {
        qVi: (a, b) => `Khi trao đổi về ${a} ${b}, cần chuẩn bị những thông tin gì?`,
        qEn: (a, b) => `What details should I prepare regarding ${a} ${b}?`,
        aVi: (a, b) => `Hãy chuẩn bị 2–3 ảnh rõ nét (cận cảnh và toàn nhánh), ngày bắt đầu thấy dấu hiệu, số lượng cây nghi ngờ, giống nhãn và thời tiết gần đây. Thông tin gọn gàng giúp mọi người hỗ trợ nhanh và chính xác hơn.`,
        aEn: (a, b) => `Gather 2–3 sharp photos (close-up and branch view), date first seen, number of affected trees, variety, and recent weather. Clear details speed up helpful guidance.`,
      },
      {
        qVi: (a, b) => `Nên đặt câu hỏi ngắn gọn thế nào liên quan tới ${a} ${b}?`,
        qEn: (a, b) => `How can I ask a clear question about ${a} ${b}?`,
        aVi: (a, b) => `Bạn chỉ cần nói rõ: cây nhãn mấy tuổi, đang giai đoạn ra đọt hay mang trái, mới thấy trên mấy cành và đã đánh dấu chưa. Cách mô tả cụ thể luôn dễ nhận khuyến nghị sát thực tế nhất.`,
        aEn: (a, b) => `Simply share tree age, current growth stage (flush vs fruiting), how many branches look unusual, and whether you have tagged them. Specific context earns the most practical answers.`,
      },
      {
        qVi: (a, b) => `Bao lâu nên cập nhật lại thông tin về ${a} ${b}?`,
        qEn: (a, b) => `How often should I follow up on ${a} ${b}?`,
        aVi: (a, b) => `Thông thường cứ 7 đến 14 ngày kiểm tra một lần, hoặc sớm hơn nếu sau cơn mưa lớn thấy thêm nhiều chồi biến dạng. Lưu lại ảnh từng lần sẽ thấy rõ chiều hướng tăng hay giảm.`,
        aEn: (a, b) => `Every 7–14 days is a good rhythm, or sooner if more distorted shoots appear after heavy rain. Comparing dated photos makes trends immediately clear.`,
      },
      {
        qVi: (a, b) => `Điều gì không nên tự ý làm khi xử lý vấn đề ${a} ${b}?`,
        qEn: (a, b) => `What should I avoid doing on my own regarding ${a} ${b}?`,
        aVi: (a, b) => `Không tự pha nhiều loại thuốc hóa học, không dùng theo đơn truyền miệng chưa có người chuyên môn xác nhận, và không kết luận chắc chắn bệnh chỉ từ một tấm ảnh mờ. An toàn sức khỏe và cây trồng luôn đặt lên đầu.`,
        aEn: (a, b) => `Do not mix unverified chemicals, follow rumor-based recipes without expert confirmation, or diagnose from a single blurry image. Safety for growers and orchards always comes first.`,
      },
      {
        qVi: (a, b) => `Lợi ích thực tế lớn nhất của ${a} ${b} là gì?`,
        qEn: (a, b) => `What is the biggest practical benefit of ${a} ${b}?`,
        aVi: (a, b) => `Giúp bà con phát hiện sớm, tránh tốn tiền vô ích cho thuốc không đúng bệnh, bảo vệ sức khỏe người chăm vườn và giảm nguy cơ lây lan sang các vườn nhãn lân cận.`,
        aEn: (a, b) => `It supports early detection, prevents wasted spending on wrong treatments, protects grower health, and lowers the risk of spread to neighboring orchards.`,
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
      { vi: "ngân hàng tìm kiếm 3.000 câu hỏi", en: "searching the 3,000 Q&A bank" },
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
    ],
    dimsC: [
      {
        qVi: (a, b) => `Cách dùng tính năng ${a} ${b} sao cho đơn giản nhất?`,
        qEn: (a, b) => `What is the easiest way to use ${a} ${b}?`,
        aVi: (a, b) => `Bạn chỉ cần mở đúng tab Sàng lọc hoặc Trò chuyện, bấm vào nút tương ứng được làm chữ to dễ chạm rồi làm theo hướng dẫn ngắn trên màn hình. Ứng dụng thiết kế ưu tiên ngón tay cái nên thao tác rất gọn trên điện thoại.`,
        aEn: (a, b) => `Open either the Screen or Chat tab, tap the large clearly labeled control, and follow the short on-screen prompt. Every primary button is sized for comfortable thumb use on mobile.`,
      },
      {
        qVi: (a, b) => `Nếu gặp trục trặc với ${a} ${b} thì khắc phục thế nào?`,
        qEn: (a, b) => `How do I troubleshoot issues with ${a} ${b}?`,
        aVi: (a, b) => `Hãy kiểm tra lại quyền truy cập trình duyệt (nếu dùng camera/micro), đảm bảo kết nối mạng ổn định rồi thử bấm lại hoặc tải lại trang. Nếu vẫn chưa bật được micro/camera, bạn vẫn có thể chọn ảnh có sẵn hoặc gõ chữ bình thường.`,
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
        aVi: (a, b) => `Mở giao diện, tra cứu 3.000 câu hỏi, tải CSV/JSON và dùng mô hình MobileNetV2 chạy trực tiếp trên máy đều không tốn lượt AI. Chỉ khi bạn gửi ảnh hoặc câu hỏi mới lên dịch vụ AI máy chủ thì mới tính vào hạn mức chung miễn phí.`,
        aEn: (a, b) => `Browsing the interface, searching the 3,000 Q&A bank, downloading CSV/JSON, and running local MobileNetV2 use zero AI quota. Only new cloud analysis or AI chat requests count toward the free quota.`,
      },
      {
        qVi: (a, b) => `Có cần đăng nhập tài khoản để dùng ${a} ${b} không?`,
        qEn: (a, b) => `Do I need an account login to use ${a} ${b}?`,
        aVi: (a, b) => `Không cần đăng nhập! Bà con mở đường dẫn là dùng ngay được cả hai mục Sàng lọc và Trò chuyện, lịch sử trò chuyện cũng được lưu tạm ngay trên máy để tránh bị mất khi lỡ tải lại trang.`,
        aEn: (a, b) => `No login required! Open the link and use both Screen and Chat immediately. Recent chat messages are saved locally on your device so accidental refreshes do not wipe them.`,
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
    ],
    dimsC: [
      {
        qVi: (a, b) => `Khi theo dõi bệnh chổi rồng trên ${a} ${b}, có cần để ý đặc điểm lá riêng không?`,
        qEn: (a, b) => `When scouting witches' broom on ${a} ${b}, are leaf traits slightly different?`,
        aVi: (a, b) => `Mỗi giống như ${a.vi} có màu lá non, độ rộng phiến lá và độ bóng hơi khác nhau. Vì vậy tốt nhất hãy luôn so sánh cành nghi ngờ với một cành khỏe mạnh của CHÍNH cây đó hoặc cùng giống ngay bên cạnh.`,
        aEn: (a, b) => `Varieties like ${a.en} differ slightly in young leaf tint, width, and gloss. Always compare a suspect shoot against a healthy shoot from the SAME tree or same variety right beside it.`,
      },
      {
        qVi: (a, b) => `Nên theo dõi cơi đọt non của ${a} ${b} như thế nào cho hiệu quả?`,
        qEn: (a, b) => `How should I monitor new flushes on ${a} ${b}?`,
        aVi: (a, b) => `Tập trung quan sát kỹ các đầu chồi non hướng sáng và mặt dưới lá non ngay khi cơi mới nhú. Chụp 1 ảnh chuẩn lúc mới ra lá giúp bạn dễ phát hiện nhanh nếu đợt sau bất thường.`,
        aEn: (a, b) => `Focus on sunlit shoot tips and leaf undersides as soon as a new flush opens. Taking one baseline photo helps spot unusual changes immediately on future flushes.`,
      },
      {
        qVi: (a, b) => `Với ${a} ${b}, bao lâu chụp ảnh kiểm tra lại một lần là hợp lý?`,
        qEn: (a, b) => `For ${a} ${b}, how often should I retake screening photos?`,
        aVi: (a, b) => `Nếu cây khỏe bình thường, chỉ cần soi mắt mỗi tuần và chụp lưu mỗi đợt đọt mới. Nếu đã có cành nghi ngờ, hãy chụp lại đúng vị trí đó mỗi 7–14 ngày để xem diễn biến.`,
        aEn: (a, b) => `On healthy trees, weekly visual checks plus one photo per new flush are plenty. On flagged branches, retake from the same angle every 7–14 days to compare progression.`,
      },
      {
        qVi: (a, b) => `Lưu ý tỉa tán phòng bệnh cho ${a} ${b} có điểm nào đặc biệt?`,
        qEn: (a, b) => `What canopy pruning habit helps prevent issues on ${a} ${b}?`,
        aVi: (a, b) => `Giữ tán mở vừa phải để nắng gió lọt đều, không để cành giao quá dày tạo ẩm lâu ngày và nhớ vệ sinh kéo/dao sạch giữa các cây khi thực hiện tỉa cành.`,
        aEn: (a, b) => `Keep canopies moderately open so light and air circulate, prevent dense damp interlocking limbs, and clean pruning tools between trees.`,
      },
      {
        qVi: (a, b) => `Khi nào người chăm ${a} ${b} nên nhờ người có kinh nghiệm xem trực tiếp?`,
        qEn: (a, b) => `When should growers with ${a} ${b} invite an expert to inspect in person?`,
        aVi: (a, b) => `Khi phát hiện chồi non xoăn tụ chùm lặp lại trên nhiều nhánh, có dấu hiệu giống nhau ở cây kế bên hoặc kết quả sàng lọc qua ảnh báo chưa chắc chắn nhiều lần liên tiếp.`,
        aEn: (a, b) => `Call an expert when curled, bunched shoots repeat across several branches, appear on neighboring trees, or repeatedly produce uncertain photo screenings.`,
      },
    ],
  },
];

const items = [];
const seenVi = new Set();
const seenEn = new Set();

let counter = 1;
for (const cat of CATEGORIES) {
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
        seenVi.add(qVi);
        seenEn.add(qEn);

        const id = `q-${String(counter).padStart(4, "0")}`;
        counter += 1;
        items.push({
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
}

if (items.length !== 3000) {
  throw new Error(`Expected 3000 items, got ${items.length}`);
}

const payload = {
  version: "1.0.0",
  total: items.length,
  categories: CATEGORIES.map((c) => ({
    id: c.id,
    labelVi: c.labelVi,
    labelEn: c.labelEn,
  })),
  items,
};

fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
fs.writeFileSync(OUTPUT_PATH, JSON.stringify(payload), "utf8");
const stats = fs.statSync(OUTPUT_PATH);
console.log(
  `Generated ${items.length} unique bilingual Q&A items -> ${OUTPUT_PATH} (${(
    stats.size /
    1024 /
    1024
  ).toFixed(2)} MB raw)`
);
