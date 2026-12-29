import type { Dictionary } from "./en";

const ar: Dictionary = {
  meta: {
    title: "Content Hub",
    description:
      "تابع حساباتك على يوتيوب وإنستغرام وتيك توك، ونمو جمهورك، وأهدافك في مكان واحد.",
  },
  brand: {
    name: "Content Hub",
    tagline: "متابعة المحتوى والأهداف",
  },
  nav: {
    label: "التنقل الرئيسي",
    workspace: "مساحة العمل",
    overview: "نظرة عامة",
    platforms: "المنصات",
    goals: "الأهداف",
    analytics: "التحليلات",
    settings: "الإعدادات",
    toggleSidebar: "إظهار أو إخفاء القائمة الجانبية",
  },
  theme: {
    label: "المظهر",
    light: "فاتح",
    dark: "داكن",
    system: "حسب النظام",
  },
  language: {
    label: "اللغة",
    switchTo: "English",
    switchLabel: "التبديل إلى الإنجليزية",
  },
  account: {
    label: "الحساب",
    signOut: "تسجيل الخروج",
    signingOut: "جارٍ تسجيل الخروج…",
  },
  login: {
    title: "تسجيل الدخول",
    heading: "تسجيل الدخول إلى Content Hub",
    description: "أدخل بيانات حسابك لفتح لوحة التحكم.",
    emailLabel: "البريد الإلكتروني",
    emailPlaceholder: "name@example.com",
    passwordLabel: "كلمة المرور",
    passwordPlaceholder: "أدخل كلمة المرور",
    showPassword: "إظهار كلمة المرور",
    hidePassword: "إخفاء كلمة المرور",
    submit: "تسجيل الدخول",
    submitting: "جارٍ تسجيل الدخول…",
    invalidCredentials: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
    tooManyAttempts: "محاولات كثيرة جدًا. انتظر قليلًا ثم أعد المحاولة.",
    genericError: "تعذّر تسجيل الدخول الآن. تحقق من اتصالك ثم أعد المحاولة.",
    privateNote:
      "لوحة خاصة — لا يمكن تسجيل الدخول إلا لصاحب الحساب، ولا يوجد تسجيل حساب جديد.",
    footer: "Content Hub · مساحة عمل شخصية للتحليلات",
  },
  pages: {
    overview: {
      title: "نظرة عامة",
      description: "ملخص سريع لحساباتك وأهدافك وتقدّمك في لمحة واحدة.",
      placeholderTitle: "لم تُبنَ النظرة العامة بعد",
      placeholderDescription:
        "ستظهر هنا الإجماليات الفعلية والأهداف النشطة وأحدث الإنجازات والمواعيد القادمة في المرحلة 07، بعد تجهيز قاعدة البيانات ونظام تتبّع الأهداف.",
      phase: "المرحلة 07 · نظرة عامة على اللوحة",
    },
    platforms: {
      title: "المنصات",
      description: "أدر حسابات يوتيوب وإنستغرام وتيك توك التي تتابعها.",
      placeholderTitle: "إدارة المنصات في المرحلة 04",
      placeholderDescription:
        "ستتمكن هنا من إضافة حساباتك وتعديلها وربطها بالـ API، مع حالة اتصال واضحة وموعد آخر مزامنة.",
      phase: "المرحلة 04 · إدارة المنصات",
    },
    goals: {
      title: "الأهداف",
      description: "أنشئ أهدافًا قابلة للقياس لنمو محتواك وتابعها حتى الموعد النهائي.",
      placeholderTitle: "إدارة الأهداف في المرحلة 05",
      placeholderDescription:
        "ستتمكن هنا من إنشاء أهداف قابلة للقياس وربطها بمنصة أو جعلها عامة، وتعديلها وحذفها وتصفيتها.",
      phase: "المرحلة 05 · إدارة الأهداف",
    },
    analytics: {
      title: "التحليلات",
      description: "استعرض تطوّر جمهورك ومشاهداتك بمرور الوقت.",
      placeholderTitle: "الرسوم البيانية في المرحلة 08",
      placeholderDescription:
        "ستُبنى هنا رسوم نمو الجمهور والمشاهدات وتقدّم الأهداف ومقارنة المنصات من قياسات فعلية محفوظة، مع فلاتر الفترة الزمنية والمنصة.",
      phase: "المرحلة 08 · التحليلات والرسوم البيانية",
    },
    settings: {
      title: "الإعدادات",
      description: "تحكّم في المزامنة والمظهر وتفضيلات اللوحة.",
      placeholderTitle: "الإعدادات في المرحلة 11",
      placeholderDescription:
        "ستتمكن هنا من ضبط جدول المزامنة والمنطقة الزمنية وتفضيلات اللوحة ومزامنة كل حساب وتصدير البيانات.",
      phase: "المرحلة 11 · الإعدادات والتفضيلات",
    },
  },
  states: {
    loading: "جارٍ التحميل…",
    errorTitle: "تعذّر تحميل هذا القسم",
    errorDescription:
      "حدث خطأ أثناء عرض هذه الصفحة. أعد المحاولة، وإذا استمرت المشكلة فراجع سجلات الخادم.",
    retry: "إعادة المحاولة",
    errorReference: "المرجع",
    notFoundTitle: "الصفحة غير موجودة",
    notFoundDescription: "العنوان الذي فتحته لا يطابق أي صفحة في Content Hub.",
    backToOverview: "العودة إلى النظرة العامة",
  },
  footer: {
    version: "الإصدار 0.1 · الأساس",
  },
};

export default ar;
