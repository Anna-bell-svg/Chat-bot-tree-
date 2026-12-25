import type { AppLanguage, PermissionKind } from "@/src/lib/storage";
import type { FollowUpQuestionId } from "@/src/shared/longan";

export interface PermissionCopy {
  askTitle: string;
  askBody: string;
  askNote: string;
  askConfirm: string;
  deniedTitle: string;
  deniedBody: string;
  deniedSteps: string[];
  unsupportedTitle: string;
  unsupportedBody: string;
}

export interface TranslationBundle {
  brandSubtitle: string;
  tabScreening: string;
  tabChat: string;
  navMainAria: string;
  navMobileAria: string;
  langSwitchAria: string;
  permLater: string;
  permRetry: string;
  permClose: string;
  permPrivacyLabel: string;
  permissions: Record<PermissionKind, PermissionCopy>;
  screen: {
    heroTitle: string;
    heroSubtitle: string;
    btnCamera: string;
    btnGallery: string;
    photoTip: string;
    consentTitle: string;
    consentOnDesc: string;
    consentOffDesc: string;
    consentAria: string;
    samplesTitle: string;
    sampleHealthyLabel: string;
    sampleHealthyCaption: string;
    sampleFruitLabel: string;
    sampleFruitCaption: string;
    sampleBroomLabel: string;
    sampleBroomCaption: string;
    sampleBroomBadge: string;
    samplesCredit: string;
    advancedTitle: string;
    advancedDesc: string;
    advancedLoadedPrefix: string;
    advancedRemove: string;
    advancedLoading: string;
    advancedPickBtn: string;
    previewSampleTag: string;
    previewUserTag: string;
    changePhoto: string;
    analyzingTitle: string;
    analyzingSubtitle: string;
    analyzeErrorTitle: string;
    retry: string;
    retake: string;
    resultHeading: string;
    confidenceLabel: string;
    adviceHeading: string;
    observationsHeading: string;
    crossCheckDone: string;
    crossCheckPrompt: string;
    crossCheckRunning: string;
    crossCheckBtn: string;
    uploadUploading: string;
    uploadSent: string;
    uploadSkippedSample: string;
    uploadSkippedOptOut: string;
    uploadRetry: string;
    askAboutResultBtn: string;
    scanAnotherBtn: string;
    followUpToggle: string;
    followUpTitle: string;
    followUpSubtitle: string;
    followUpAnsweredPrefix: string;
    followUpAnsweredSuffix: string;
    disclaimer: string;
    yes: string;
    no: string;
    unknown: string;
  };
  chat: {
    contextPrefix: string;
    detachContext: string;
    detachContextAria: string;
    emptyTitle: string;
    emptySubtitleBeforePhoto: string;
    emptySubtitlePhotoWord: string;
    emptySubtitleMid: string;
    emptySubtitleMicWord: string;
    emptySubtitleAfterMic: string;
    quickPrompts: string[];
    defaultImagePrompt: string;
    analyzingBubble: string;
    resultCardLabel: string;
    confidenceLabel: string;
    uploadUploading: string;
    uploadSent: string;
    uploadSkippedOptOut: string;
    uploadRetry: string;
    followUpToggle: string;
    typingLabel: string;
    listeningBanner: string;
    stopListening: string;
    dismissNotice: string;
    voiceLangLabel: string;
    menuCamera: string;
    menuGallery: string;
    attachAria: string;
    inputPlaceholder: string;
    sendAria: string;
    micStartAria: string;
    micStopAria: string;
    voiceNotClear: string;
    voiceStartError: string;
  };
  errorBoundary: {
    title: string;
    body: string;
    reload: string;
  };
  guide: {
    replayLabel: string;
    replayAria: string;
    welcomeBadge: string;
    welcomeTitle: string;
    welcomeBody: string;
    welcomeNote: string;
    startBtn: string;
    skipToUseBtn: string;
    dontShowAgainLabel: string;
    prevBtn: string;
    nextBtn: string;
    finishBtn: string;
    skipBtn: string;
    stepLabelPrefix: string;
    steps: {
      media: { title: string; body: string };
      composer: { title: string; body: string };
      faq: { title: string; body: string };
      privacy: { title: string; body: string };
      language: { title: string; body: string };
    };
  };
  followUpQuestions: Record<FollowUpQuestionId, { prompt: string; hint: string }>;
  classNames: Record<string, string>;
  statusDefaultAdvice: Record<string, string>;
}

const VI: TranslationBundle = {
  brandSubtitle: "Kiểm tra bệnh lá nhãn",
  tabScreening: "Sàng lọc",
  tabChat: "Trò chuyện",
  navMainAria: "Điều hướng chính",
  navMobileAria: "Chuyển mục chính",
  langSwitchAria: "Chọn ngôn ngữ",
  permLater: "Để sau",
  permRetry: "Thử lại",
  permClose: "Đóng",
  permPrivacyLabel: "Quyền riêng tư",
  permissions: {
    microphone: {
      askTitle: "Cho phép bật micro để nói câu hỏi",
      askBody:
        "Bạn có thể nói trực tiếp bằng tiếng Việt hoặc tiếng Anh, ứng dụng sẽ tự điền chữ vào ô tin nhắn để khỏi phải gõ nhiều.",
      askNote:
        "Giọng nói chỉ dùng để chuyển thành chữ ngay trên trình duyệt, không lưu lại tệp ghi âm.",
      askConfirm: "Bật micro",
      deniedTitle: "Micro đang bị chặn trên trình duyệt",
      deniedBody:
        "Trình duyệt chưa cho phép ứng dụng dùng micro nên tôi chưa nghe được câu hỏi của bạn.",
      deniedSteps: [
        "Bấm vào biểu tượng ổ khóa hoặc cài đặt bên cạnh thanh địa chỉ web.",
        "Chuyển mục Micro sang chế độ Cho phép (Allow).",
        "Quay lại ứng dụng và bấm Thử lại.",
      ],
      unsupportedTitle: "Thiết bị chưa hỗ trợ nhập bằng giọng nói",
      unsupportedBody:
        "Trình duyệt trên máy này chưa có tính năng nhận diện giọng nói. Bạn vẫn có thể gõ câu hỏi, bấm gợi ý nhanh hoặc gửi ảnh lá nhãn bình thường.",
    },
    camera: {
      askTitle: "Cho phép mở máy ảnh chụp lá nhãn",
      askBody:
        "Dùng máy ảnh để chụp gần một chiếc lá hoặc chồi nhãn ngay ngoài vườn giúp kiểm tra dấu hiệu bệnh chổi rồng rõ hơn.",
      askNote:
        "Ứng dụng chỉ mở máy ảnh khi bạn bấm chụp; việc gửi ảnh đóng góp luôn theo đúng công tắc xin phép.",
      askConfirm: "Mở máy ảnh",
      deniedTitle: "Máy ảnh đang bị chặn trên trình duyệt",
      deniedBody:
        "Thiết bị chưa cho phép trang web truy cập máy ảnh để chụp lá nhãn.",
      deniedSteps: [
        "Bấm vào biểu tượng ổ khóa hoặc cài đặt bên cạnh thanh địa chỉ web.",
        "Chuyển mục Máy ảnh (Camera) sang Cho phép (Allow).",
        "Bấm Thử lại hoặc chọn ảnh có sẵn từ thư viện máy.",
      ],
      unsupportedTitle: "Không mở được máy ảnh trực tiếp",
      unsupportedBody:
        "Bạn có thể chụp bằng ứng dụng máy ảnh sẵn có rồi bấm Chọn từ thư viện để kiểm tra nhé.",
    },
    photos: {
      askTitle: "Cho phép chọn ảnh từ thiết bị",
      askBody:
        "Chọn ảnh lá hoặc chồi nhãn đã chụp sẵn trong máy để kiểm tra nhanh tình trạng khỏe mạnh hay nghi bệnh chổi rồng.",
      askNote:
        "Chỉ ảnh bạn chủ động chọn mới được đưa vào ứng dụng để kiểm tra.",
      askConfirm: "Chọn ảnh",
      deniedTitle: "Chưa mở được thư viện ảnh",
      deniedBody:
        "Vui lòng cấp quyền truy cập Ảnh/Tệp cho trình duyệt trong phần cài đặt của điện thoại rồi thử lại.",
      deniedSteps: [
        "Mở Cài đặt điện thoại hoặc trình duyệt đang dùng.",
        "Cho phép quyền Ảnh & Video / Bộ nhớ cho trình duyệt.",
        "Quay lại và bấm Thử lại.",
      ],
      unsupportedTitle: "Thiết bị chưa hỗ trợ chọn tệp ảnh",
      unsupportedBody:
        "Bạn thử mở ứng dụng bằng Chrome hoặc Safari phiên bản mới hơn nhé.",
    },
  },
  screen: {
    heroTitle: "Chụp lá nhãn để kiểm tra nhanh",
    heroSubtitle:
      "Ứng dụng hỗ trợ bạn nhận biết sớm dấu hiệu nghi bệnh chổi rồng trên lá và chồi nhãn.",
    btnCamera: "Chụp ảnh ngay",
    btnGallery: "Chọn từ máy",
    photoTip:
      "Mẹo nhỏ: Đưa máy lại gần một chiếc lá hoặc chồi non ở nơi đủ sáng để kết quả rõ ràng hơn.",
    consentTitle: "Cho phép gửi ảnh giúp cải thiện nhận diện",
    consentOnDesc:
      "Khi bạn chụp hoặc chọn ảnh thật, hệ thống sẽ tự động gửi ảnh nhỏ kèm kết quả để nhóm dự án kiểm tra và giúp ứng dụng nhận diện đúng hơn. Không thu thập tên hay số điện thoại.",
    consentOffDesc:
      "Đang tắt chia sẻ. Ảnh bạn chụp chỉ dùng để kiểm tra ngay lúc này và không gửi lưu lên đám mây.",
    consentAria: "Cho phép gửi ảnh đóng góp",
    samplesTitle: "Xem thử bằng ảnh chụp thật ngoài vườn:",
    sampleHealthyLabel: "Lá nhãn khỏe",
    sampleHealthyCaption: "Ảnh thật ngoài vườn",
    sampleFruitLabel: "Không phải lá",
    sampleFruitCaption: "Chùm quả nhãn thật",
    sampleBroomLabel: "Nghi chổi rồng",
    sampleBroomCaption: "Chụp lá thật ngoài vườn",
    sampleBroomBadge: "Chụp thực địa",
    samplesCredit:
      "Nguồn ảnh mẫu thật: Wikimedia Commons (Gihan Jayaweera · CC BY-SA 3.0; Dinkum · CC0). Riêng mẫu bệnh chổi rồng để bạn tự chụp thực tế, không dùng ảnh vẽ AI. Ảnh mẫu xem thử không gửi lên máy chủ.",
    advancedTitle: "Tùy chọn nâng cao (mô hình riêng)",
    advancedDesc:
      "Dành cho người phụ trách dự án: nạp sẵn tệp mô hình MobileNetV2 (model.json, các tệp .bin và labels.json) để chạy trực tiếp trên máy.",
    advancedLoadedPrefix: "Đang dùng:",
    advancedRemove: "Gỡ",
    advancedLoading: "Đang nạp mô hình…",
    advancedPickBtn: "Chọn tệp mô hình (.json / .bin)",
    previewSampleTag: "Đang xem ảnh mẫu thử",
    previewUserTag: "Ảnh bạn vừa chọn",
    changePhoto: "Chọn ảnh khác",
    analyzingTitle: "Đang xem kỹ ảnh lá nhãn…",
    analyzingSubtitle: "Bạn chờ tôi trong giây lát nhé.",
    analyzeErrorTitle: "Chưa kiểm tra được ảnh này",
    retry: "Thử lại",
    retake: "Chụp lại",
    resultHeading: "Kết quả kiểm tra ban đầu",
    confidenceLabel: "Mức độ chắc chắn",
    adviceHeading: "Khuyến nghị cho bạn",
    observationsHeading: "Những dấu hiệu nhìn thấy",
    crossCheckDone: "Kết quả đối chiếu thêm",
    crossCheckPrompt:
      "Muốn kiểm tra thêm một lần nữa qua mạng để chắc chắn hơn?",
    crossCheckRunning: "Đang đối chiếu…",
    crossCheckBtn: "Đối chiếu thêm",
    uploadUploading: "Đang gửi mẫu kiểm tra giúp cải thiện nhận diện…",
    uploadSent: "Đã gửi mẫu kiểm tra. Cảm ơn bạn đã đóng góp.",
    uploadSkippedSample: "Đây là ảnh mẫu thử nên không gửi lưu lên máy chủ.",
    uploadSkippedOptOut:
      "Bạn đang tắt chia sẻ — ảnh này chỉ kiểm tra trên máy.",
    uploadRetry: "Thử gửi lại",
    askAboutResultBtn: "Hỏi thêm về kết quả này",
    scanAnotherBtn: "Chụp lá khác",
    followUpToggle: "Kiểm tra kỹ hơn bằng 4 câu hỏi nhanh",
    followUpTitle: "Xác nhận nhanh 4 dấu hiệu trên cây",
    followUpSubtitle:
      "Bạn nhìn trực tiếp lá và chồi trên cây rồi bấm chọn đáp án gần đúng nhất.",
    followUpAnsweredPrefix: "Sau khi trả lời",
    followUpAnsweredSuffix: "câu",
    disclaimer:
      "Lưu ý: Kết quả chỉ mang tính sàng lọc ban đầu. Khi nghi bệnh chổi rồng, bạn nên báo cán bộ khuyến nông địa phương kiểm tra trực tiếp trước khi xử lý.",
    yes: "Có",
    no: "Không",
    unknown: "Không rõ",
  },
  chat: {
    contextPrefix: "Đang hỏi về:",
    detachContext: "Bỏ gắn",
    detachContextAria: "Bỏ gắn kết quả ảnh",
    emptyTitle: "Trò chuyện cùng Nhãn Xanh",
    emptySubtitleBeforePhoto: "Bạn bấm biểu tượng",
    emptySubtitlePhotoWord: "ảnh",
    emptySubtitleMid: "để gửi lá nhãn kiểm tra ngay, bấm",
    emptySubtitleMicWord: "micro",
    emptySubtitleAfterMic:
      "để nói câu hỏi tiếng Việt hoặc tiếng Anh, hoặc chọn nhanh gợi ý bên dưới.",
    quickPrompts: [
      "Bệnh chổi rồng nhận biết sớm thế nào?",
      "Bệnh chổi rồng lây lan ra sao?",
      "Thấy cây nghi chổi rồng nên làm gì trước?",
      "Chụp ảnh lá nhãn thế nào cho dễ kiểm tra?",
    ],
    defaultImagePrompt: "Kiểm tra giúp tôi lá nhãn này nhé",
    analyzingBubble: "Tôi đang xem kỹ ảnh lá nhãn bạn vừa gửi…",
    resultCardLabel: "Kết quả kiểm tra nhanh",
    confidenceLabel: "Độ chắc chắn",
    uploadUploading: "Đang gửi mẫu kiểm tra…",
    uploadSent: "Đã gửi mẫu giúp cải thiện nhận diện.",
    uploadSkippedOptOut: "Đang tắt chia sẻ — ảnh chỉ kiểm tra trên máy.",
    uploadRetry: "Thử gửi lại",
    followUpToggle: "Kiểm tra kỹ hơn bằng 4 câu hỏi nhanh",
    typingLabel: "Đang soạn câu trả lời…",
    listeningBanner: "Đang nghe… nói câu hỏi rồi bấm Dừng",
    stopListening: "Dừng",
    dismissNotice: "Đóng thông báo",
    voiceLangLabel: "Giọng nói:",
    menuCamera: "Chụp ảnh lá nhãn",
    menuGallery: "Chọn từ thư viện",
    attachAria: "Gửi ảnh lá nhãn",
    inputPlaceholder: "Tin nhắn…",
    sendAria: "Gửi câu hỏi",
    micStartAria: "Nói câu hỏi bằng micro",
    micStopAria: "Dừng ghi giọng nói",
    voiceNotClear: "Tôi chưa nghe rõ giọng nói. Bạn bấm lại nút micro và nói gần hơn nhé.",
    voiceStartError: "Không mở được micro lúc này. Bạn thử bấm lại hoặc gõ câu hỏi nhé.",
  },
  errorBoundary: {
    title: "Ứng dụng gặp trục trặc nhỏ",
    body: "Bạn bấm tải lại trang để tiếp tục kiểm tra lá nhãn nhé.",
    reload: "Tải lại ứng dụng",
  },
  guide: {
    replayLabel: "Hướng dẫn",
    replayAria: "Mở hướng dẫn 5 bước dễ dùng",
    welcomeBadge: "Dành cho người mới",
    welcomeTitle: "Tôi chỉ bạn cách dùng trong 5 bước ngắn nhé",
    welcomeBody:
      "Bản dễ dùng vẫn giữ nguyên đầy đủ mọi chức năng gốc của Nhãn Xanh. Tôi sẽ lần lượt chỉ vào từng nút thật để bạn thao tác ngay không lo nhầm.",
    welcomeNote:
      "Lưu ý: Mọi kết quả chỉ là sàng lọc ban đầu. Khi nghi bệnh chổi rồng hoặc có dấu hiệu lạ, bạn nên báo cán bộ khuyến nông địa phương kiểm tra trước khi xử lý.",
    startBtn: "Bắt đầu hướng dẫn",
    skipToUseBtn: "Bỏ qua để dùng ngay",
    dontShowAgainLabel: "Không tự hiện lại trên thiết bị này",
    prevBtn: "Quay lại",
    nextBtn: "Tiếp theo",
    finishBtn: "Hoàn tất",
    skipBtn: "Bỏ qua",
    stepLabelPrefix: "Bước",
    steps: {
      media: {
        title: "Chụp hoặc chọn ảnh lá nhãn",
        body: "Bạn nhấn Camera để chụp trực tiếp lá hoặc chồi non đủ sáng, hoặc nhấn Ảnh từ tệp để chọn ảnh đã chụp sẵn trên máy.",
      },
      composer: {
        title: "Hỏi bằng chữ hoặc giọng nói",
        body: "Bạn gõ câu hỏi về lá nhãn vào ô này, hoặc nhấn biểu tượng micro để nói trực tiếp bằng tiếng Việt hay tiếng Anh rồi gửi đi.",
      },
      faq: {
        title: "Kho 1.000.000 tổ hợp & 10.000 câu gốc",
        body: "Nhấn mục 1M câu để tra cứu nhanh ngay cả khi mạng yếu hoặc không có mạng, sau đó chọn câu phù hợp để đưa thẳng vào cuộc trò chuyện.",
      },
      privacy: {
        title: "Lịch sử & Quyền riêng tư",
        body: "Tại đây bạn xem lại các cuộc trò chuyện cũ và bật/tắt Đóng góp mẫu ẩn danh. Nhấn nút dấu chấm than (!) bên cạnh để đọc rõ cách bảo vệ dữ liệu.",
      },
      language: {
        title: "Đổi ngôn ngữ Việt / Anh",
        body: "Nhấn nút VI / EN để chuyển toàn bộ giao diện, câu hỏi nhanh và câu trả lời sang tiếng Việt hoặc tiếng Anh. Bạn có thể mở lại hướng dẫn bất cứ lúc nào từ biểu tượng dấu hỏi (?).",
      },
    },
  },
  followUpQuestions: {
    la_non_chum: {
      prompt: "Lá non có bị xoăn nhỏ và tụ thành chùm dày như bó chổi không?",
      hint: "Đây là dấu hiệu dễ nhận ra nhất của bệnh chổi rồng.",
    },
    choi_bien_dang: {
      prompt: "Đầu chồi hoặc nhánh non có bị ngắn lại, mọc chụm bất thường không?",
      hint: "Bạn nhìn thêm các chồi ngay cạnh lá vừa chụp.",
    },
    trieu_chung_khac: {
      prompt: "Có thấy dấu hiệu lạ khác như đốm nâu, phấn trắng hay cháy mép lá không?",
      hint: "Nếu có dấu hiệu khác, nên nhờ cán bộ khuyến nông xem trực tiếp.",
    },
    da_kiem_tra: {
      prompt: "Cây này đã có cán bộ khuyến nông hoặc người có kinh nghiệm xem trực tiếp chưa?",
      hint: "Nên kiểm tra lại thực tế trước khi cắt tỉa hoặc xử lý vườn.",
    },
  },
  classNames: {
    choi_rong: "Nghi bệnh chổi rồng",
    healthy: "Lá khỏe mạnh",
    khong_phai_la_nhan: "Không phải lá nhãn",
  },
  statusDefaultAdvice: {
    choi_rong:
      "Lá có dấu hiệu nghi bệnh chổi rồng. Bạn nên đánh dấu cây và báo cán bộ khuyến nông xem trực tiếp trước khi cắt tỉa hay phun thuốc.",
    healthy:
      "Lá nhãn nhìn khỏe mạnh. Bạn tiếp tục chăm sóc bình thường và theo dõi thêm các đợt chồi non mới.",
    khong_phai_la_nhan:
      "Ảnh chưa rõ hoặc không phải lá nhãn. Bạn vui lòng chụp lại gần một chiếc lá hoặc chồi nhãn đủ sáng nhé.",
  },
};

const EN: TranslationBundle = {
  brandSubtitle: "Longan leaf screening",
  tabScreening: "Screen",
  tabChat: "Chat",
  navMainAria: "Main navigation",
  navMobileAria: "Switch view",
  langSwitchAria: "Switch language",
  permLater: "Not now",
  permRetry: "Try again",
  permClose: "Close",
  permPrivacyLabel: "Privacy",
  permissions: {
    microphone: {
      askTitle: "Allow microphone for voice questions",
      askBody:
        "Speak directly in Vietnamese or English and we will turn your voice into text in the chat bar so you do not have to type.",
      askNote:
        "Voice is converted to text right in your browser. No audio recordings are saved or uploaded.",
      askConfirm: "Allow microphone",
      deniedTitle: "Microphone is blocked in your browser",
      deniedBody:
        "Your browser did not grant microphone access, so voice input cannot listen right now.",
      deniedSteps: [
        "Tap the lock or settings icon next to the website address bar.",
        "Switch Microphone permission to Allow.",
        "Return here and tap Try again.",
      ],
      unsupportedTitle: "Voice input is not supported here",
      unsupportedBody:
        "This browser does not support speech recognition. You can still type questions, tap quick suggestions, or send leaf photos.",
    },
    camera: {
      askTitle: "Allow camera to capture longan leaves",
      askBody:
        "Take a close-up photo of a longan leaf or shoot outdoors to screen for signs of witches' broom disease.",
      askNote:
        "The camera only opens when you choose to take a photo. Cloud sharing always follows your consent switch.",
      askConfirm: "Open camera",
      deniedTitle: "Camera is blocked in your browser",
      deniedBody:
        "Your browser is currently blocking camera access for this website.",
      deniedSteps: [
        "Tap the lock or settings icon next to the website address bar.",
        "Switch Camera permission to Allow.",
        "Tap Try again, or pick an existing photo from your library.",
      ],
      unsupportedTitle: "Direct camera is unavailable",
      unsupportedBody:
        "You can take a photo with your phone's camera app and then tap Choose from library.",
    },
    photos: {
      askTitle: "Allow selecting photos from your device",
      askBody:
        "Choose a clear photo of longan leaves or shoots from your gallery to check whether they look healthy or show witches' broom signs.",
      askNote:
        "Only the photo you explicitly pick is processed by the app.",
      askConfirm: "Choose photo",
      deniedTitle: "Cannot open photo library",
      deniedBody:
        "Please allow Photo / File access for your browser in your device settings and try again.",
      deniedSteps: [
        "Open your phone or browser Settings.",
        "Allow Photos & Media / Storage permission for this browser.",
        "Return here and tap Try again.",
      ],
      unsupportedTitle: "Photo selection is not supported",
      unsupportedBody:
        "Please try opening this app in an updated version of Chrome or Safari.",
    },
  },
  screen: {
    heroTitle: "Snap a longan leaf for a quick check",
    heroSubtitle:
      "Helps spot early signs of longan witches' broom disease on young shoots and leaves right in the orchard.",
    btnCamera: "Take photo",
    btnGallery: "Choose photo",
    photoTip:
      "Tip: Move closer to a single leaf or young shoot in good natural light for a clearer result.",
    consentTitle: "Allow sharing photos to improve accuracy",
    consentOnDesc:
      "When you capture or pick a real photo, a small preview and screening result are sent automatically to help improve recognition. No name or phone number is collected.",
    consentOffDesc:
      "Sharing is turned off. Photos you check stay on your device and are not uploaded.",
    consentAria: "Allow sharing photos to improve accuracy",
    samplesTitle: "Try with real orchard photos:",
    sampleHealthyLabel: "Healthy leaf",
    sampleHealthyCaption: "Real field photo",
    sampleFruitLabel: "Not a leaf",
    sampleFruitCaption: "Real longan fruits",
    sampleBroomLabel: "Witches' broom",
    sampleBroomCaption: "Capture in orchard",
    sampleBroomBadge: "Field capture",
    samplesCredit:
      "Real photo credits: Wikimedia Commons (Gihan Jayaweera · CC BY-SA 3.0; Dinkum · CC0). No AI-generated sample images are used. Sample photos are never uploaded.",
    advancedTitle: "Advanced option (custom model)",
    advancedDesc:
      "For project owners: load your own MobileNetV2 files (model.json, .bin shards, and labels.json) to run offline on-device.",
    advancedLoadedPrefix: "Active:",
    advancedRemove: "Remove",
    advancedLoading: "Loading model…",
    advancedPickBtn: "Select model files (.json / .bin)",
    previewSampleTag: "Viewing sample photo",
    previewUserTag: "Your selected photo",
    changePhoto: "Change photo",
    analyzingTitle: "Checking the longan leaf…",
    analyzingSubtitle: "Please wait a moment.",
    analyzeErrorTitle: "Could not check this photo",
    retry: "Try again",
    retake: "Retake",
    resultHeading: "Initial screening result",
    confidenceLabel: "Confidence",
    adviceHeading: "Recommended next step",
    observationsHeading: "What we noticed",
    crossCheckDone: "Cross-check result",
    crossCheckPrompt: "Want a quick online second check for extra confidence?",
    crossCheckRunning: "Cross-checking…",
    crossCheckBtn: "Cross-check",
    uploadUploading: "Sending sample to help improve accuracy…",
    uploadSent: "Sample sent. Thank you for contributing.",
    uploadSkippedSample: "Sample photo — not uploaded to the server.",
    uploadSkippedOptOut: "Sharing is off — checked locally only.",
    uploadRetry: "Retry send",
    askAboutResultBtn: "Ask about this result",
    scanAnotherBtn: "Scan another leaf",
    followUpToggle: "Check closer with 4 quick questions",
    followUpTitle: "Quick 4-symptom check",
    followUpSubtitle:
      "Look directly at the leaves and young shoots on the tree and tap the closest answer.",
    followUpAnsweredPrefix: "After answering",
    followUpAnsweredSuffix: "questions",
    disclaimer:
      "Note: This is an initial screening only. If witches' broom is suspected, ask a local agricultural extension officer to inspect the tree before taking action.",
    yes: "Yes",
    no: "No",
    unknown: "Not sure",
  },
  chat: {
    contextPrefix: "Asking about:",
    detachContext: "Clear",
    detachContextAria: "Detach photo result context",
    emptyTitle: "Chat with Nhãn Xanh",
    emptySubtitleBeforePhoto: "Tap the",
    emptySubtitlePhotoWord: "photo",
    emptySubtitleMid: "icon to send a leaf for checking, tap the",
    emptySubtitleMicWord: "microphone",
    emptySubtitleAfterMic:
      "to speak in Vietnamese or English, or pick a quick question below.",
    quickPrompts: [
      "How do I spot witches' broom early?",
      "How does witches' broom spread?",
      "What should I do first if a tree looks infected?",
      "How should I photograph a longan leaf clearly?",
    ],
    defaultImagePrompt: "Please check this longan leaf for me",
    analyzingBubble: "Checking the leaf photo you just sent…",
    resultCardLabel: "Quick check result",
    confidenceLabel: "Confidence",
    uploadUploading: "Sending sample…",
    uploadSent: "Sample sent to help improve accuracy.",
    uploadSkippedOptOut: "Sharing is off — checked locally only.",
    uploadRetry: "Retry send",
    followUpToggle: "Check closer with 4 quick questions",
    typingLabel: "Drafting reply…",
    listeningBanner: "Listening… speak your question, then tap Stop",
    stopListening: "Stop",
    dismissNotice: "Dismiss notice",
    voiceLangLabel: "Voice:",
    menuCamera: "Take leaf photo",
    menuGallery: "Choose from library",
    attachAria: "Send longan leaf photo",
    inputPlaceholder: "Message…",
    sendAria: "Send message",
    micStartAria: "Speak question with microphone",
    micStopAria: "Stop voice input",
    voiceNotClear: "Could not catch your voice clearly. Tap the mic and speak closer.",
    voiceStartError: "Could not start the microphone. Please try again or type instead.",
  },
  errorBoundary: {
    title: "Something went wrong",
    body: "Please reload the page to continue checking your longan leaves.",
    reload: "Reload app",
  },
  guide: {
    replayLabel: "Guide",
    replayAria: "Open 5-step quick guide",
    welcomeBadge: "Quick starter guide",
    welcomeTitle: "Let me show you around in 5 short steps",
    welcomeBody:
      "This beginner-friendly entry keeps 100% of Nhãn Xanh's original features. I will highlight each real button one by one so you can get started comfortably.",
    welcomeNote:
      "Note: Results are initial screenings only. If witches' broom or unusual signs appear, ask a local agricultural extension officer to confirm before taking action.",
    startBtn: "Start guide",
    skipToUseBtn: "Skip and start",
    dontShowAgainLabel: "Don't show automatically on this device",
    prevBtn: "Back",
    nextBtn: "Next",
    finishBtn: "Done",
    skipBtn: "Skip",
    stepLabelPrefix: "Step",
    steps: {
      media: {
        title: "Capture or pick a leaf photo",
        body: "Tap Camera to snap a close-up of a young shoot or leaf in good light, or tap From files to choose an existing photo on your device.",
      },
      composer: {
        title: "Ask by text or voice",
        body: "Type your question here, or tap the microphone icon to speak in Vietnamese or English before sending.",
      },
      faq: {
        title: "1,000,000 Q&A & 10,000 base library",
        body: "Open 1M Q&A to search quickly even offline, then insert any helpful answer straight into your conversation.",
      },
      privacy: {
        title: "History & Privacy controls",
        body: "Review past conversations here and toggle anonymous sample contribution. Tap the exclamation (!) button beside it to see how your privacy is protected.",
      },
      language: {
        title: "Switch Vietnamese / English",
        body: "Tap VI / EN to switch the entire app and replies between Vietnamese and English. You can replay this guide anytime using the question (?) button.",
      },
    },
  },
  followUpQuestions: {
    la_non_chum: {
      prompt: "Are young leaves small, curled, and tightly bunched like a broom?",
      hint: "This is the clearest sign of longan witches' broom.",
    },
    choi_bien_dang: {
      prompt: "Are young shoots shortened or growing in abnormal tight clusters?",
      hint: "Check nearby shoots right next to the photographed leaf.",
    },
    trieu_chung_khac: {
      prompt: "Do you see other signs like brown spots, white mildew, or scorched edges?",
      hint: "Other symptoms should be inspected by an extension officer.",
    },
    da_kiem_tra: {
      prompt: "Has an extension officer or experienced grower checked this tree directly?",
      hint: "Always verify in person before pruning or treating.",
    },
  },
  classNames: {
    choi_rong: "Suspected witches' broom",
    healthy: "Healthy leaf",
    khong_phai_la_nhan: "Not a longan leaf",
  },
  statusDefaultAdvice: {
    choi_rong:
      "Signs point to suspected witches' broom. Mark the tree and ask a local extension officer to confirm before pruning or spraying.",
    healthy:
      "This leaf looks healthy. Keep caring for the tree normally and monitor new young shoots.",
    khong_phai_la_nhan:
      "This image is unclear or not a longan leaf. Please retake closer to a single longan leaf in good light.",
  },
};

export function getTranslations(lang: AppLanguage): TranslationBundle {
  return lang === "en" ? EN : VI;
}

export function getLocalizedClassName(
  lang: AppLanguage,
  labelKey: string,
  fallback: string
): string {
  const dict = getTranslations(lang).classNames;
  return dict[labelKey] || fallback;
}
