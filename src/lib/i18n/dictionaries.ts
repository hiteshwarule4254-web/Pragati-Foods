import type { Language } from "@/lib/data/types";

export interface UiDictionary {
  nav: {
    home: string;
    products: string;
    story: string;
    process: string;
    delivery: string;
    contact: string;
    cart: string;
    searchPlaceholder: string;
    searchButton: string;
    allProducts: string;
    languageLabel: string;
  };
  demoBanner: {
    label: string;
    message: string;
    adminLink: string;
  };
  sections: {
    categoriesTitle: string;
    categoriesSubtitle: string;
    featuredTitle: string;
    featuredSubtitle: string;
    viewAllProducts: string;
    whyChooseTitle: string;
    whyChooseSubtitle: string;
    storyBadge: string;
    processTitle: string;
    processSubtitle: string;
    deliveryTitle: string;
    deliverySubtitle: string;
    reviewsTitle: string;
    reviewsEmptyTitle: string;
    reviewsEmptyBody: string;
    reviewsInviteCta: string;
    faqTitle: string;
    faqSubtitle: string;
  };
  product: {
    inStock: string;
    lowStock: string;
    outOfStock: string;
    popularBadge: string;
    demoBadge: string;
    conceptLabel: string;
    conceptNotice: string;
    mrp: string;
    sellingPrice: string;
    netQuantity: string;
    packSize: string;
    quantity: string;
    addToCart: string;
    addedToCart: string;
    viewDetails: string;
    enquireWhatsapp: string;
    shareProduct: string;
    copiedLink: string;
    view3d: string;
    hide3d: string;
    fallbackImageNote: string;
    pouchColors: string;
    rotateHint: string;
    ingredients: string;
    allergens: string;
    storage: string;
    shelfLife: string;
    manufacturer: string;
    customerCare: string;
    declarationsTitle: string;
    relatedProducts: string;
    organicPendingNotice: string;
  };
  deliveryChecker: {
    pincodeLabel: string;
    pincodePlaceholder: string;
    checkBtn: string;
    checking: string;
    selectAreaLabel: string;
    availableBadge: string;
    confirmBadge: string;
    unavailableBadge: string;
    feeLabel: string;
    freeLabel: string;
    minOrderLabel: string;
    freeThresholdLabel: string;
    pickupAvailable: string;
    scheduleLabel: string;
    enquiryCta: string;
    whatsappConfirmCta: string;
    invalidPincode: string;
  };
  cart: {
    title: string;
    emptyTitle: string;
    emptyBody: string;
    browseProducts: string;
    subtotal: string;
    deliveryCharge: string;
    estimatedTotal: string;
    selectLocationPrompt: string;
    customerName: string;
    customerPhone: string;
    customerType: string;
    customerTypes: {
      household: string;
      retailer: string;
      hotel_restaurant: string;
      other: string;
    };
    addressLine: string;
    paymentMethod: string;
    paymentOptions: {
      cod: string;
      upi_verified: string;
      pickup: string;
    };
    upiDisclaimer: string;
    notesLabel: string;
    submitOrderEnquiry: string;
    reviewModalTitle: string;
    reviewModalNotice: string;
    orderRefLabel: string;
    openWhatsappBtn: string;
    whatsappUnconfiguredNote: string;
    removeItem: string;
    minOrderWarning: string;
  };
  footer: {
    quickLinks: string;
    policiesHeading: string;
    deliveryPolicy: string;
    privacyPolicy: string;
    termsPolicy: string;
    refundPolicy: string;
    supportHeading: string;
    fssaiHeading: string;
    fssaiDisclaimer: string;
    organicStatus: string;
    adminPortal: string;
    rightsNote: string;
  };
}

export const DICTIONARIES: Record<Language, UiDictionary> = {
  mr: {
    nav: {
      home: "मुख्यपृष्ठ",
      products: "आमची उत्पादने",
      story: "आमची ओळख",
      process: "तयार करण्याची पद्धत",
      delivery: "डिलिव्हरी भाग",
      contact: "संपर्क साधा",
      cart: "कार्ट",
      searchPlaceholder: "गव्हाचे पीठ, ज्वारी, बाजरी, बेसन शोधा...",
      searchButton: "शोधा",
      allProducts: "सर्व उत्पादने",
      languageLabel: "भाषा",
    },
    demoBanner: {
      label: "डेमो आवृत्ती (Demo Mode)",
      message:
        "ही स्टेज १ नमुना माहिती आहे. प्रत्यक्ष विक्रीपूर्वी अ‍ॅडमिनमधून ब्रँडचे नाव, पत्ता, FSSAI क्रमांक व किंमती भरा.",
      adminLink: "अ‍ॅडमिन डॅशबोर्ड",
    },
    sections: {
      categoriesTitle: "उत्पादन श्रेणी",
      categoriesSubtitle: "दररोजच्या स्वयंपाकासाठी विविध धान्य व डाळींची पिठे",
      featuredTitle: "निवडक उत्पादने",
      featuredSubtitle:
        "स्वच्छ, परवडणारे व स्पष्ट दर किलो किंमतीसह घरगुती व किरकोळ पॅक",
      viewAllProducts: "सर्व उत्पादने पहा",
      whyChooseTitle: "आम्हाला का निवडावे?",
      whyChooseSubtitle:
        "अनावश्यक दाव्यांशिवाय फक्त प्रामाणिक स्थानिक उत्पादन व पारदर्शकता",
      storyBadge: "स्थानिक विश्वास",
      processTitle: "धान्य ते पॅक — आमची उत्पादन प्रक्रिया",
      processSubtitle:
        "व्यवसायात प्रत्यक्ष पाळले जाणारे टप्पे (अ‍ॅडमिनमधून बदलता येणारे)",
      deliveryTitle: "तुमच्या भागात डिलिव्हरी उपलब्ध आहे का?",
      deliverySubtitle:
        "महाराष्ट्रातील पिनकोड आणि गाव/शहर निवडून सेवा, शुल्क व पिकअप पहा",
      reviewsTitle: "ग्राहकांचे अभिप्राय",
      reviewsEmptyTitle: "अद्याप कोणताही प्रकाशित अभिप्राय नाही",
      reviewsEmptyBody:
        "आम्ही कधीही खोटे अभिप्राय किंवा बनावट रेटिंग्ज टाकत नाही. तुम्ही आमचे उत्पादन वापरले असल्यास तुमचा खरा अनुभव नोंदवा.",
      reviewsInviteCta: "तुमचा अभिप्राय नोंदवा",
      faqTitle: "नेहमी विचारले जाणारे प्रश्न (FAQs)",
      faqSubtitle: "डिलिव्हरी, पॅक आकार, पेमेंट व साठवणुकीबद्दल खरी माहिती",
    },
    product: {
      inStock: "उपलब्ध",
      lowStock: "मर्यादित साठा",
      outOfStock: "सध्या संपले",
      popularBadge: "ग्राहक पसंती",
      demoBadge: "डेमो नमुना",
      conceptLabel: "नमुना पॅकेजिंग संकल्पना (Demo Packaging)",
      conceptNotice:
        "अंतिम व्यावसायिक पॅकेजिंग पूर्ण होईपर्यंत हे चित्र/३डी दृश्य केवळ नमुना संकल्पना दर्शवते. प्रत्यक्ष पॅक यापेक्षा वेगळे असू शकते.",
      mrp: "किरकोळ किंमत (MRP)",
      sellingPrice: "विक्री किंमत",
      netQuantity: "निव्वळ वजन",
      packSize: "पॅक आकार",
      quantity: "नग",
      addToCart: "कार्टमध्ये टाका",
      addedToCart: "कार्टमध्ये जोडले",
      viewDetails: "तपशील पहा",
      enquireWhatsapp: "व्हॉट्सअ‍ॅपवर चौकशी करा",
      shareProduct: "उत्पादन शेअर करा",
      copiedLink: "लिंक कॉपी झाली",
      view3d: "३डी पॅक संकल्पना पहा",
      hide3d: "३डी दृश्य बंद करा",
      fallbackImageNote:
        "कमी इंटरनेट किंवा वेबजीएल नसलेल्या फोनसाठी जलद २डी चित्र वापरले आहे.",
      pouchColors: "पॅकेजिंग रंग संकल्पना",
      rotateHint: "बोटाने किंवा माऊसने ३६०° फिरवून पहा",
      ingredients: "घटक (Ingredients)",
      allergens: "अ‍ॅलर्जी सूचना",
      storage: "साठवणूक सूचना",
      shelfLife: "प्रमाणित टिकाऊ कालावधी",
      manufacturer: "उत्पादक व पॅकर तपशील",
      customerCare: "ग्राहक सेवा",
      declarationsTitle: "वैधानिक व गुणवत्ता घोषणा",
      relatedProducts: "इतर संबंधित उत्पादने",
      organicPendingNotice:
        "टीप: सेंद्रिय (Organic) प्रमाणपत्र प्रक्रिया सुरू आहे; प्रमाणपत्र मिळेपर्यंत आम्ही कोणताही सेंद्रिय दावा करत नाही.",
    },
    deliveryChecker: {
      pincodeLabel: "६ अंकी पिनकोड",
      pincodePlaceholder: "उदा. 413102",
      checkBtn: "तपासा",
      checking: "तपासत आहे...",
      selectAreaLabel: "तुमचे गाव / शहर / तालुका निवडा",
      availableBadge: "डिलिव्हरी उपलब्ध",
      confirmBadge: "खात्रीसाठी संपर्क साधा",
      unavailableBadge: "सध्या सेवा उपलब्ध नाही",
      feeLabel: "डिलिव्हरी शुल्क",
      freeLabel: "मोफत",
      minOrderLabel: "किमान ऑर्डर",
      freeThresholdLabel: "मोफत डिलिव्हरी मर्यादा",
      pickupAvailable: "केंद्रावरून पिकअप उपलब्ध आहे",
      scheduleLabel: "वेळापत्रक / माहिती",
      enquiryCta: "क्षेत्रासाठी चौकशी पाठवा",
      whatsappConfirmCta: "व्हॉट्सअ‍ॅपवर खात्री करा",
      invalidPincode: "कृपया वैध ६ अंकी भारतीय पिनकोड टाका.",
    },
    cart: {
      title: "तुमचे शॉपिंग कार्ट",
      emptyTitle: "तुमचे कार्ट सध्या रिकामे आहे",
      emptyBody: "ताजे गव्हाचे, ज्वारीचे, बाजरीचे पीठ किंवा बेसन निवडण्यासाठी उत्पादने पहा.",
      browseProducts: "उत्पादने पहा",
      subtotal: "एकूण उत्पादने किंमत",
      deliveryCharge: "डिलिव्हरी शुल्क",
      estimatedTotal: "अंदाजे एकूण रक्कम",
      selectLocationPrompt: "अचूक डिलिव्हरी शुल्कासाठी खाली पिनकोड व गाव तपासा",
      customerName: "पूर्ण नाव",
      customerPhone: "१० अंकी मोबाईल क्रमांक",
      customerType: "ग्राहक प्रकार",
      customerTypes: {
        household: "घरगुती कुटुंब",
        retailer: "किराणा दुकान / व्यापारी",
        hotel_restaurant: "हॉटेल / खानावळ / रेस्टॉरंट",
        other: "इतर",
      },
      addressLine: "घर क्रमांक / गल्ली / दुकान पत्ता",
      paymentMethod: "पेमेंट पसंती",
      paymentOptions: {
        cod: "कॅश ऑन डिलिव्हरी (COD)",
        upi_verified: "व्यवसाय UPI (खात्री केल्यानंतर)",
        pickup: "केंद्रावर पिकअप पेमेंट",
      },
      upiDisclaimer:
        "टीप: ऑर्डर निश्चित होईपर्यंत व व्यवसाय मालकांनी पेमेंट तपासल्याशिवाय UPI पेमेंट पूर्ण मानले जात नाही.",
      notesLabel: "अतिरिक्त टीप (ऐच्छिक)",
      submitOrderEnquiry: "व्हॉट्सअ‍ॅप ऑर्डर संदेश तयार करा",
      reviewModalTitle: "व्हॉट्सअ‍ॅपवर पाठवण्यापूर्वी ऑर्डर संदेश तपासा",
      reviewModalNotice:
        "तुमची ऑर्डर 'खात्री बाकी' (Pending Confirmation) स्थितीत नोंदवली गेली आहे. व्हॉट्सअ‍ॅप उघडल्याने ऑर्डर आपोआप निश्चित किंवा पेड होत नाही.",
      orderRefLabel: "ऑर्डर संदर्भ क्रमांक",
      openWhatsappBtn: "व्हॉट्सअ‍ॅप उघडा व संदेश पाठवा",
      whatsappUnconfiguredNote:
        "व्यवसायाचा व्हॉट्सअ‍ॅप क्रमांक अद्याप अ‍ॅडमिनमध्ये जोडलेला नाही. तुम्ही हा संदेश कॉपी करून ठेवू शकता.",
      removeItem: "काढा",
      minOrderWarning: "या भागासाठी किमान ऑर्डर मर्यादा पूर्ण होणे आवश्यक आहे.",
    },
    footer: {
      quickLinks: "महत्त्वाची पाने",
      policiesHeading: "धोरणे व अटी",
      deliveryPolicy: "डिलिव्हरी धोरण",
      privacyPolicy: "गोपनीयता धोरण",
      termsPolicy: "अटी व शर्ती",
      refundPolicy: "रद्द व परतावा धोरण",
      supportHeading: "संपर्क व पत्ता",
      fssaiHeading: "FSSAI व पारदर्शकता",
      fssaiDisclaimer:
        "FSSAI नोंदणी म्हणजे अन्न सुरक्षा नियमांचे पालन असून ती सरकारी गुणवत्ता प्रमाणपत्र किंवा हमी दर्शवत नाही.",
      organicStatus: "सेंद्रिय प्रमाणपत्र स्थिती: प्रक्रिया प्रलंबित (सध्या दावा केलेला नाही)",
      adminPortal: "व्यवसाय अ‍ॅडमिन लॉगिन",
      rightsNote: "स्टेज १ स्थानिक महाराष्ट्र ई-कॉमर्स प्रणाली",
    },
  },
  en: {
    nav: {
      home: "Home",
      products: "Our Products",
      story: "Our Story",
      process: "How We Make It",
      delivery: "Delivery Areas",
      contact: "Contact Us",
      cart: "Cart",
      searchPlaceholder: "Search wheat atta, jowar, bajra, besan...",
      searchButton: "Search",
      allProducts: "All Products",
      languageLabel: "Language",
    },
    demoBanner: {
      label: "Demonstration Mode",
      message:
        "Showing clearly labelled Stage 1 demo data. Configure your real business name, address, FSSAI number, and products in Admin before commercial launch.",
      adminLink: "Open Admin",
    },
    sections: {
      categoriesTitle: "Product Categories",
      categoriesSubtitle: "Everyday flours and grain staples for local homes and shops",
      featuredTitle: "Featured Products",
      featuredSubtitle:
        "Transparent pack sizes, INR pricing, per-kg unit economics, and live stock status",
      viewAllProducts: "View All Products",
      whyChooseTitle: "Why Choose Us",
      whyChooseSubtitle:
        "Grounded in real, verifiable local practices—never inflated marketing claims",
      storyBadge: "Local Roots",
      processTitle: "How We Make It",
      processSubtitle:
        "Configurable step-by-step milling and packing workflow",
      deliveryTitle: "Check Local Delivery Availability",
      deliverySubtitle:
        "Enter your 6-digit Maharashtra PIN code and choose your village, town, or taluka",
      reviewsTitle: "Customer Feedback",
      reviewsEmptyTitle: "No Approved Reviews Published Yet",
      reviewsEmptyBody:
        "We never publish fake ratings or invented testimonials. If you have ordered from us locally, share your genuine feedback below.",
      reviewsInviteCta: "Submit Your Feedback",
      faqTitle: "Frequently Asked Questions",
      faqSubtitle: "Clear, factual answers about Stage 1 delivery, ordering, and compliance",
    },
    product: {
      inStock: "In Stock",
      lowStock: "Low Stock",
      outOfStock: "Out of Stock",
      popularBadge: "Popular (Verified Orders)",
      demoBadge: "Demo Item",
      conceptLabel: "Illustrative Packaging Concept",
      conceptNotice:
        "Packaging imagery and 3D pouch renders represent an illustrative concept until final commercial packaging is printed.",
      mrp: "MRP",
      sellingPrice: "Selling Price",
      netQuantity: "Net Quantity",
      packSize: "Pack Size",
      quantity: "Quantity",
      addToCart: "Add to Cart",
      addedToCart: "Added to Cart",
      viewDetails: "View Details",
      enquireWhatsapp: "Enquire on WhatsApp",
      shareProduct: "Share Product",
      copiedLink: "Link Copied",
      view3d: "View 3D Concept Pouch",
      hide3d: "Hide 3D Viewer",
      fallbackImageNote:
        "Optimized 2D view shown for low-bandwidth or non-WebGL devices.",
      pouchColors: "Packaging Colour Options",
      rotateHint: "Drag or swipe to rotate 360°",
      ingredients: "Ingredients",
      allergens: "Allergen Information",
      storage: "Storage Instructions",
      shelfLife: "Verified Shelf Life",
      manufacturer: "Manufacturer & Packer",
      customerCare: "Customer Care",
      declarationsTitle: "Mandatory Product & Legal Declarations",
      relatedProducts: "Related Products",
      organicPendingNotice:
        "Note: Organic certification is currently being pursued. No organic or chemical-free claims are made until verified.",
    },
    deliveryChecker: {
      pincodeLabel: "6-Digit PIN Code",
      pincodePlaceholder: "e.g. 413102",
      checkBtn: "Check",
      checking: "Checking...",
      selectAreaLabel: "Select Village / Town / Taluka",
      availableBadge: "Delivery available",
      confirmBadge: "Contact us to confirm",
      unavailableBadge: "Delivery currently unavailable",
      feeLabel: "Delivery Fee",
      freeLabel: "Free",
      minOrderLabel: "Minimum Order",
      freeThresholdLabel: "Free Delivery Above",
      pickupAvailable: "Counter pickup available",
      scheduleLabel: "Schedule / Notes",
      enquiryCta: "Submit Area Enquiry",
      whatsappConfirmCta: "Confirm on WhatsApp",
      invalidPincode: "Please enter a valid 6-digit Indian PIN code.",
    },
    cart: {
      title: "Your Shopping Cart",
      emptyTitle: "Your cart is currently empty",
      emptyBody: "Explore everyday wheat, jowar, bajra, multigrain flours, and besan.",
      browseProducts: "Explore Products",
      subtotal: "Subtotal",
      deliveryCharge: "Delivery Charge",
      estimatedTotal: "Grand Total",
      selectLocationPrompt: "Check your 6-digit PIN code below to calculate delivery charges",
      customerName: "Full Name",
      customerPhone: "10-Digit Mobile Number",
      customerType: "Buyer Category",
      customerTypes: {
        household: "Household Customer",
        retailer: "Kirana / Local Retailer",
        hotel_restaurant: "Hotel / Restaurant",
        other: "Other",
      },
      addressLine: "House / Shop / Landmark Address",
      paymentMethod: "Preferred Payment Method",
      paymentOptions: {
        cod: "Cash on Delivery (where supported)",
        upi_verified: "Verified Business UPI",
        pickup: "Payment on Pickup",
      },
      upiDisclaimer:
        "Note: UPI orders are not marked paid automatically; our team verifies payment receipt before confirmation.",
      notesLabel: "Order Notes (Optional)",
      submitOrderEnquiry: "Review WhatsApp Order Message",
      reviewModalTitle: "Review Your Order Message Before Opening WhatsApp",
      reviewModalNotice:
        "Your order has been logged as Pending Confirmation. Opening WhatsApp does not automatically confirm or pay for your order.",
      orderRefLabel: "Order Enquiry Reference",
      openWhatsappBtn: "Open WhatsApp & Send",
      whatsappUnconfiguredNote:
        "Business WhatsApp number is not yet configured in Admin. You may copy this formatted message.",
      removeItem: "Remove",
      minOrderWarning: "Subtotal must meet the area minimum order amount for home delivery.",
    },
    footer: {
      quickLinks: "Quick Links",
      policiesHeading: "Policies & Legal",
      deliveryPolicy: "Delivery Policy",
      privacyPolicy: "Privacy Policy",
      termsPolicy: "Terms & Conditions",
      refundPolicy: "Cancellation & Refund Policy",
      supportHeading: "Contact & Address",
      fssaiHeading: "FSSAI & Transparency",
      fssaiDisclaimer:
        "FSSAI registration reflects statutory food business registration and is not a government endorsement of product quality.",
      organicStatus: "Organic Certification: Pending / In Progress (Not claimed)",
      adminPortal: "Admin Dashboard",
      rightsNote: "Stage 1 Local-First Maharashtra E-Commerce Platform",
    },
  },
  hi: {
    nav: {
      home: "होम",
      products: "हमारे उत्पाद",
      story: "हमारी कहानी",
      process: "बनाने की प्रक्रिया",
      delivery: "डिलीवरी क्षेत्र",
      contact: "संपर्क करें",
      cart: "कार्ट",
      searchPlaceholder: "गेहूँ आटा, ज्वार, बाजरा, बेसन खोजें...",
      searchButton: "खोजें",
      allProducts: "सभी उत्पाद",
      languageLabel: "भाषा",
    },
    demoBanner: {
      label: "डेमो मोड (Demo Mode)",
      message:
        "यह स्टेज 1 नमूना डेटा है। व्यावसायिक लॉन्च से पहले एडमिन में वास्तविक ब्रांड नाम, पता, FSSAI नंबर और कीमतें भरें।",
      adminLink: "एडमिन डैशबोर्ड",
    },
    sections: {
      categoriesTitle: "उत्पाद श्रेणियाँ",
      categoriesSubtitle: "दैनिक रसोई और स्थानीय दुकानों के लिए अनाज व दाल के आटे",
      featuredTitle: "प्रमुख उत्पाद",
      featuredSubtitle:
        "पारदर्शी पैक साइज, INR मूल्य, प्रति किलो दर और लाइव स्टॉक जानकारी",
      viewAllProducts: "सभी उत्पाद देखें",
      whyChooseTitle: "हमें क्यों चुनें?",
      whyChooseSubtitle:
        "बिना किसी झूठे दावे के ईमानदार स्थानीय उत्पादन और पारदर्शिता",
      storyBadge: "स्थानीय जड़ें",
      processTitle: "हम इसे कैसे बनाते हैं",
      processSubtitle:
        "व्यवसाय द्वारा अपनाए जाने वाले वास्तविक चरण (एडमिन से बदलने योग्य)",
      deliveryTitle: "अपने क्षेत्र में डिलीवरी जांचें",
      deliverySubtitle:
        "महाराष्ट्र का 6 अंकों का पिन कोड डालें और गाँव/कस्बा चुनें",
      reviewsTitle: "ग्राहकों की राय",
      reviewsEmptyTitle: "अभी कोई प्रकाशित समीक्षा नहीं है",
      reviewsEmptyBody:
        "हम कभी भी नकली समीक्षाएं या बनावटी रेटिंग नहीं दिखाते। यदि आपने उत्पाद उपयोग किया है तो अपनी सच्ची राय साझा करें।",
      reviewsInviteCta: "अपनी राय दर्ज करें",
      faqTitle: "अक्सर पूछे जाने वाले प्रश्न (FAQs)",
      faqSubtitle: "डिलीवरी, पैक साइज, भुगतान और भंडारण की सही जानकारी",
    },
    product: {
      inStock: "उपलब्ध",
      lowStock: "सीमित स्टॉक",
      outOfStock: "स्टॉक समाप्त",
      popularBadge: "ग्राहक पसंद",
      demoBadge: "डेमो उत्पाद",
      conceptLabel: "नमूना पैकेजिंग कॉन्सेप्ट",
      conceptNotice:
        "अंतिम व्यावसायिक पैकेजिंग तैयार होने तक यह चित्र और 3D दृश्य केवल एक नमूना कॉन्सेप्ट है।",
      mrp: "एमआरपी (MRP)",
      sellingPrice: "बिक्री मूल्य",
      netQuantity: "शुद्ध मात्रा",
      packSize: "पैक साइज",
      quantity: "मात्रा",
      addToCart: "कार्ट में जोड़ें",
      addedToCart: "कार्ट में जोड़ा गया",
      viewDetails: "विवरण देखें",
      enquireWhatsapp: "व्हाट्सएप पर पूछें",
      shareProduct: "उत्पाद साझा करें",
      copiedLink: "लिंक कॉपी हुआ",
      view3d: "3D पैक कॉन्सेप्ट देखें",
      hide3d: "3D दृश्य बंद करें",
      fallbackImageNote:
        "कम नेटवर्क या बिना WebGL वाले डिवाइस के लिए तेज़ 2D चित्र दिखाया गया है।",
      pouchColors: "पैकेजिंग रंग विकल्प",
      rotateHint: "360° घुमाने के लिए ड्रैग या स्वाइप करें",
      ingredients: "सामग्री",
      allergens: "एलर्जी जानकारी",
      storage: "भंडारण निर्देश",
      shelfLife: "प्रमाणित शेल्फ लाइफ",
      manufacturer: "निर्माता और पैकर",
      customerCare: "ग्राहक सेवा",
      declarationsTitle: "अनिवार्य उत्पाद व कानूनी घोषणाएं",
      relatedProducts: "अन्य संबंधित उत्पाद",
      organicPendingNotice:
        "नोट: ऑर्गेनिक प्रमाणन की प्रक्रिया चल रही है। प्रमाणन मिलने तक कोई ऑर्गेनिक दावा नहीं किया जाता।",
    },
    deliveryChecker: {
      pincodeLabel: "6 अंकों का पिन कोड",
      pincodePlaceholder: "जैसे 413102",
      checkBtn: "जांचें",
      checking: "जांच जारी...",
      selectAreaLabel: "गाँव / कस्बा / तालुका चुनें",
      availableBadge: "डिलीवरी उपलब्ध है",
      confirmBadge: "पुष्टि के लिए संपर्क करें",
      unavailableBadge: "डिलीवरी अभी उपलब्ध नहीं है",
      feeLabel: "डिलीवरी शुल्क",
      freeLabel: "मुफ़्त",
      minOrderLabel: "न्यूनतम ऑर्डर",
      freeThresholdLabel: "मुफ़्त डिलीवरी सीमा",
      pickupAvailable: "केंद्र से पिकअप उपलब्ध है",
      scheduleLabel: "समय / विवरण",
      enquiryCta: "क्षेत्र पूछताछ भेजें",
      whatsappConfirmCta: "व्हाट्सएप पर पुष्टि करें",
      invalidPincode: "कृपया 6 अंकों का मान्य भारतीय पिन कोड दर्ज करें।",
    },
    cart: {
      title: "आपका शॉपिंग कार्ट",
      emptyTitle: "आपका कार्ट अभी खाली है",
      emptyBody: "गेहूँ, ज्वार, बाजरा, मल्टीग्रेन आटा और बेसन देखने के लिए उत्पाद देखें।",
      browseProducts: "उत्पाद देखें",
      subtotal: "उप-योग (Subtotal)",
      deliveryCharge: "डिलीवरी शुल्क",
      estimatedTotal: "कुल राशि",
      selectLocationPrompt: "डिलीवरी शुल्क जानने के लिए नीचे पिन कोड और गाँव जांचें",
      customerName: "पूरा नाम",
      customerPhone: "10 अंकों का मोबाइल नंबर",
      customerType: "ग्राहक श्रेणी",
      customerTypes: {
        household: "घरेलू परिवार",
        retailer: "किराना दुकान / व्यापारी",
        hotel_restaurant: "होटल / रेस्टॉरंट",
        other: "अन्य",
      },
      addressLine: "मकान / दुकान / स्थान पता",
      paymentMethod: "भुगतान का पसंदीदा तरीका",
      paymentOptions: {
        cod: "कैश ऑन डिलीवरी (COD)",
        upi_verified: "सत्यापित व्यवसाय UPI",
        pickup: "पिकअप पर भुगतान",
      },
      upiDisclaimer:
        "नोट: UPI भुगतान मालिक द्वारा जांच के बाद ही सत्यापित माना जाता है।",
      notesLabel: "अतिरिक्त टिप्पणी (वैकल्पिक)",
      submitOrderEnquiry: "व्हाट्सएप ऑर्डर संदेश देखें",
      reviewModalTitle: "व्हाट्सएप खोलने से पहले अपना ऑर्डर संदेश जांचें",
      reviewModalNotice:
        "आपका ऑर्डर 'पुष्टि लंबित' (Pending Confirmation) के रूप में दर्ज किया गया है। व्हाट्सएप खोलने से ऑर्डर स्वतः पक्का या भुगतान नहीं होता।",
      orderRefLabel: "ऑर्डर संदर्भ क्रमांक",
      openWhatsappBtn: "व्हाट्सएप खोलें और भेजें",
      whatsappUnconfiguredNote:
        "एडमिन में व्यवसाय व्हाट्सएप नंबर अभी सेट नहीं है। आप यह संदेश कॉपी कर सकते हैं।",
      removeItem: "हटाएं",
      minOrderWarning: "डिलीवरी के लिए न्यूनतम ऑर्डर राशि पूरी होनी चाहिए।",
    },
    footer: {
      quickLinks: "त्वरित लिंक",
      policiesHeading: "नीतियाँ और शर्तें",
      deliveryPolicy: "डिलीवरी नीति",
      privacyPolicy: "गोपनीयता नीति",
      termsPolicy: "नियम और शर्तें",
      refundPolicy: "रद्दीकरण व रिफंड नीति",
      supportHeading: "संपर्क और पता",
      fssaiHeading: "FSSAI और पारदर्शिता",
      fssaiDisclaimer:
        "FSSAI पंजीकरण केवल कानूनी खाद्य व्यवसाय पंजीकरण है और उत्पाद गुणवत्ता की सरकारी गारंटी नहीं है।",
      organicStatus: "ऑर्गेनिक प्रमाणन: प्रक्रियाधीन (दावा नहीं किया गया)",
      adminPortal: "एडमिन डैशबोर्ड",
      rightsNote: "स्टेज 1 स्थानीय महाराष्ट्र ई-कॉमर्स प्लेटफ़ॉर्म",
    },
  },
};
