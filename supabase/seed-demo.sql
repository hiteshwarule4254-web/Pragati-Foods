-- ============================================================================
-- CLEARLY LABELLED DEMONSTRATION DATA (STAGE 1)
-- Replace all [DEMO] / [CONFIGURE] entries via /admin before commercial launch.
-- Zero fake reviews, zero fake organic badges, zero fake FSSAI/UPI credentials.
-- ============================================================================

insert into public.business_settings (
  id, brand_name, brand_tagline_en, brand_tagline_mr, brand_tagline_hi,
  owns_mill, whatsapp_number, contact_phone, contact_email, business_address,
  fssai_number, fssai_scope, fssai_status_label,
  verified_upi_id, verified_upi_payee_name, cod_enabled, pickup_enabled, pickup_address,
  default_language, feature_organic_certified, feature_online_payments, feature_customer_accounts, feature_3d_viewer, is_demo_config
)
values (
  1,
  '[DEMO BRAND NAME — CONFIGURE IN ADMIN]',
  'Everyday stone-ground & milled grain flours for local Maharashtra kitchens',
  'महाराष्ट्रातील घरांसाठी दररोजचे ताजे व स्वच्छ धान्य पीठ',
  'महाराष्ट्र के परिवारों के लिए रोज़मर्रा का साफ़ और ताज़ा अनाज आटा',
  true,
  '',
  '',
  '',
  '[DEMO ADDRESS PLACEHOLDER — TALUKA & DISTRICT, MAHARASHTRA]',
  '',
  '[OWNER TO ENTER VERIFIED FSSAI REGISTRATION SCOPE]',
  'FSSAI Registered — Registration Number Pending Owner Entry',
  '',
  '',
  true,
  true,
  '[OWNER TO ENTER MILL / PICKUP COUNTER ADDRESS]',
  'mr',
  false,
  false,
  false,
  true,
  true
)
on conflict (id) do nothing;

insert into public.categories (slug, name_en, name_mr, name_hi, description_en, description_mr, description_hi, icon_key, sort_order, is_active, is_demo)
values
  ('wheat-atta', 'Wheat Atta (Demo)', 'गव्हाचे पीठ (डेमो)', 'गेहूँ का आटा (डेमो)', 'Everyday whole wheat chakki atta for soft daily rotis.', 'दररोजच्या मऊ चपात्यांसाठी दळलेले संपूर्ण गव्हाचे पीठ.', 'रोज़ की नरम रोटियों के लिए चक्की का साबुत गेहूँ आटा।', 'wheat', 1, true, true),
  ('multigrain-atta', 'Multigrain Atta (Demo)', 'मल्टीग्रेन पीठ (डेमो)', 'मल्टीग्रेन आटा (डेमो)', 'Balanced blend of wheat and traditional regional grains.', 'गहू आणि पारंपारिक तृणधान्यांचे समतोल मिश्रण.', 'गेहूँ और पारंपरिक अनाजों का संतुलित मिश्रण।', 'layers', 2, true, true),
  ('jowar-flour', 'Jowar Flour (Demo)', 'ज्वारीचे पीठ (डेमो)', 'ज्वार का आटा (डेमो)', 'Traditional Maharashtra bhakri jowar flour.', 'महाराष्ट्रातील पारंपारिक भाकरीसाठी ज्वारीचे पीठ.', 'पारंपरिक भाकरी के लिए ज्वार का आटा।', 'sprout', 3, true, true),
  ('bajra-flour', 'Bajra Flour (Demo)', 'बाजरीचे पीठ (डेमो)', 'बाजरे का आटा (डेमो)', 'Freshly milled pearl millet flour for winter and everyday bhakri.', 'थंडीसाठी व दररोजच्या भाकरीसाठी ताजे बाजरीचे पीठ.', 'सर्दियों और रोज़ाना भाकरी के लिए ताज़ा बाजरा आटा।', 'sun', 4, true, true),
  ('besan', 'Besan (Demo)', 'बेसन (डेमो)', 'बेसन (डेमो)', 'Fine gram flour from cleaned chana dal.', 'स्वच्छ चणा डाळीपासून दळलेले बारीक बेसन.', 'साफ़ चना दाल से पिसा बारीक बेसन।', 'package', 5, true, true),
  ('ragi-flour', 'Ragi Flour (Demo)', 'नाचणीचे पीठ (डेमो)', 'रागी का आटा (डेमो)', 'Finger millet flour for bhakri, porridge, and household cooking.', 'भाकरी, आंबील आणि घरगुती स्वयंपाकासाठी नाचणीचे पीठ.', 'भाकरी और घरेलू पकवानों के लिए रागी का आटा।', 'leaf', 6, true, true),
  ('rice-flour', 'Rice Flour (Demo)', 'तांदळाचे पीठ (डेमो)', 'चावल का आटा (डेमो)', 'Fine milled rice flour for bhakri, modak, and traditional snacks.', 'तांदळाची भाकरी, मोदक व फराळासाठी बारीक तांदळाचे पीठ.', 'चावल की भाकरी और पारंपरिक व्यंजनों के लिए आटा।', 'sparkles', 7, true, true)
on conflict (slug) do nothing;

insert into public.delivery_areas (
  slug, district, taluka, village_or_town, pincode, service_status,
  delivery_fee_paise, min_order_paise, free_delivery_threshold_paise, pickup_available,
  delivery_schedule_en, delivery_schedule_mr, delivery_schedule_hi, is_suspended, is_demo
)
values
  ('baramati-town-413102', 'Pune', 'Baramati', 'Baramati Town (Demo)', '413102', 'available', 3000, 20000, 100000, true, 'Demo schedule: Configure local days & timing in Admin', 'डेमो वेळापत्रक: अ‍ॅडमिनमधून स्थानिक दिवस व वेळ ठरवा', 'डेमो समय: एडमिन से स्थानीय दिन व समय सेट करें', false, true),
  ('malegaon-bk-413115', 'Pune', 'Baramati', 'Malegaon Bk (Demo)', '413115', 'available', 4000, 25000, 120000, true, 'Demo schedule: Configure local days & timing in Admin', 'डेमो वेळापत्रक: अ‍ॅडमिनमधून स्थानिक दिवस व वेळ ठरवा', 'डेमो समय: एडमिन से स्थानीय दिन व समय सेट करें', false, true),
  ('indapur-town-413106', 'Pune', 'Indapur', 'Indapur Town (Demo)', '413106', 'contact_to_confirm', 5000, 30000, null, false, 'Please contact on WhatsApp to confirm route day', 'मार्ग व दिवस निश्चित करण्यासाठी व्हॉट्सअ‍ॅपवर संपर्क साधा', 'डिलीवरी दिन की पुष्टि के लिए व्हाट्सएप पर संपर्क करें', false, true),
  ('phaltan-town-415523', 'Satara', 'Phaltan', 'Phaltan Town (Demo)', '415523', 'contact_to_confirm', 6000, 50000, null, false, 'Bulk & scheduled routes — confirm via WhatsApp', 'घाऊक व ठराविक मार्गासाठी व्हॉट्सअ‍ॅपवर खात्री करा', 'थोक और निर्धारित रूट के लिए व्हाट्सएप पर पुष्टि करें', false, true),
  ('pune-kothrud-411038', 'Pune', 'Pune City', 'Kothrud (Demo Unavailable)', '411038', 'unavailable', 0, 0, null, false, 'Not yet covered in Stage 1 local routes', 'स्टेज १ स्थानिक मार्गामध्ये अद्याप उपलब्ध नाही', 'स्टेज 1 स्थानीय रूट में अभी उपलब्ध नहीं है', false, true)
on conflict (slug) do nothing;

insert into public.compliance_documents (item_key, category, title, description, status)
values
  ('fssai_reg', 'Food Safety (FSSAI)', 'FSSAI Registration Number & Activity Scope', 'Enter your verified 14-digit FSSAI Registration/License number and ensure online/direct-to-consumer retailing of milled grains is covered in your scope.', 'missing'),
  ('fssai_display', 'Food Safety (FSSAI)', 'FSSAI Certificate Upload & Non-Endorsement Check', 'Upload FSSAI certificate internally and verify site never claims government endorsement of product quality.', 'missing'),
  ('legal_metrology', 'Labelling & Legal Metrology', 'Packaged Commodity Declarations (Weight, MRP, Packer, Customer Care)', 'Verify actual pouch label includes Net Quantity, MRP (incl. of all taxes), Month/Year of packing, Manufacturer/Packer address, and Customer Care phone/email.', 'missing'),
  ('shelf_life', 'Product Quality', 'Verified Best-Before / Shelf-Life Evidence', 'Confirm realistic storage duration for each milled flour SKU before publishing verified shelf life.', 'missing'),
  ('organic_policy', 'Honesty & Advertising', 'Organic Certification Restriction Verified', 'Keep organic certification toggle OFF until accredited organic certificate is obtained. Do not use organic/chemical-free claims.', 'verified'),
  ('gst_tax', 'Taxation & Invoicing', 'GST / Composition Scheme & HSN Check', 'Confirm GST applicability for unbranded vs pre-packaged labelled atta/flours with your Chartered Accountant.', 'missing'),
  ('grievance_contact', 'Consumer Protection', 'Verified Grievance / Customer Care Contact', 'Provide active WhatsApp, phone, email, and physical business address in Business Settings.', 'missing'),
  ('policies_review', 'Legal Policies', 'Delivery, Privacy, Terms & Refund Policies Review', 'Review and customize the policy templates in /admin to match actual mill operations.', 'in_review'),
  ('hosting_commercial', 'Infrastructure', 'Commercial Hosting Plan Verification', 'Ensure Vercel Pro (or commercial-permitted host) and non-pausing Supabase tier are active before public launch.', 'in_review')
on conflict (item_key) do nothing;
