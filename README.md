# UCAS Figma 0.6 beta

تعمل الواجهة الجديدة في الوضع المحلي. افتحي القائمة من أعلى اليسار ثم Try demo · Screen links واضغطي ▶ لتجربة التنقل ذهابًا وإيابًا.

- لإعداد شاشتين، استخدمي زر # مرتين ثم Zoom to fit. أضيفي عنصرًا داخل الشاشة الأولى، وحدديه ثم اختاري Prototype، وبعدها Navigate to ثم Add interaction. للتعديل أو الحذف حددي العنصر نفسه واضغطي Prototype.
- لاختبار المشروع من البداية اختاري الشاشة الأولى ثم ▶. اضغطي × في واجهة العرض للرجوع إلى التحرير.
- من Export اختاري عنصرًا أو شاشة أو الصفحة كلها. يتوفر تغيير الدقة للصور النقطية. PDF · All frames يضع كل شاشة بصفحة. HTML يصدر النموذج للتشغيل في المتصفح دون اتصال، مع قيود في بعض الحركات والتفاعلات.
- اختاري Save project · FigCraft لحفظ نسخة قابلة للتعديل ثم Open project لاستعادتها. حد الملف في مسار الحفظ 32 ميجابايت. صيغة FIG تجريبية وقد تفقد بيانات. احتفظي دائمًا بالمشروع الأصلي.
- يمكن تثبيت نسخة الاختبار فوق V5 الموقعة بالمفتاح نفسه. احفظي مشاريعك قبل التحديث.
- في حال حدوث مشكلة عرض اختاري Editor options ثم Local WebGL2. وضع التوافق 4096 مخصص للأجهزة التي لا تدعم الحد الأعلى. احفظي العمل قبل تبديل المحرك.

## Build
Open the extracted project in Android Studio with JDK 17 and Android SDK 35. Run the app module or use gradlew.bat assembleDebug on Windows. The Gradle build requires Internet for first sync. The separate test APK was compiled with ECJ, platform 35, AAPT2 and D8 and signed with a temporary test key. For ongoing distribution, build with your own stable signing key. Android 8+ and a recent Android System WebView with WebGL2 or WebGPU are required.

The local studio uses the font-capable FigCraft WebAssembly build from v4 and a compatibility variant. The compatibility build lowers the requested WebGL 2D texture dimension from 8192 to 4096 (i32.const at offset 0x83815d in this exact build). Editor UI and commands are in app/src/main/assets/figcraft/studio.js and studio.css. The underlying Rust engine source was not in the supplied Android project. Original licenses and notices are included. The online editor remains separate from the local tools.


## V6
- Tap an object to reveal Delete beside Place image in the top bar. Tap the blank canvas to hide Delete. Undo stays in the bar.
- Open Menu → Add text or select text and open Menu → Edit text. The bottom text tool is also available. The controls use English and left-to-right layout. Text content can be Arabic.
- Open Menu → Icons. Choose a size and color, then tap one of 24 editable vector icons. Select a frame first to place an icon inside it. Import SVG inserts an external vector file on the canvas. Use Place image for photos and bitmap icons.
- The adaptive launcher icon uses the splash artwork. This educational app uses FigCraft and is independent of Figma. The signing key is not included.
