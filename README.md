# Firebase Arsenal

مكتبة Node.js لإدارة مشاريع Firebase وتطبيقاتها، وتنزيل ملفات الإعداد، واستخدام خدمات Firebase الإدارية من الخادم. تحتوي أيضًا على أداة طرفية باسم `fbx` مناسبة لـ Termux.

> **حالة الإصدار:** هذه نسخة تأسيسية `1.0.0`. وظائف إدارة المشاريع والتطبيقات مبنية على Firebase Management REST API، وخدمات الخادم مبنية على Firebase Admin SDK. يجب اختبار الصلاحيات والـ APIs المفعّلة في حسابك ومشروعك قبل استخدام أوامر التعديل أو الحذف في بيئة إنتاج.

## ما الذي توفره؟

- تسجيل Google OAuth محليًا وحفظ Refresh Token في مجلد إعدادات المستخدم بصلاحيات ملفات محدودة.
- عرض مشاريع Firebase، وعرض مشاريع Google Cloud التي يمكن إضافة Firebase إليها.
- إنشاء مشروع Google Cloud، ثم إضافة خدمات Firebase إليه.
- تسجيل تطبيقات Android وiOS والويب في مشروع Firebase.
- تنزيل `google-services.json` و`GoogleService-Info.plist` وإعدادات الويب مباشرة من REST API.
- قراءة وتعديل IAM Policy للمشروع، وربط Google Analytics.
- تهيئة Firebase Admin SDK لإدارة Authentication وFirestore وRealtime Database وStorage وFCM وRemote Config وApp Check.
- واجهة CLI أساسية لإدارة المشاريع والتطبيقات، وفحص الإعدادات، واستدعاء Firebase CLI للنشر.

## المتطلبات

- Node.js 22 أو أحدث.
- حساب Google لديه الصلاحيات اللازمة على المشاريع المطلوبة.
- لمهام إدارة المشاريع والتطبيقات: OAuth Desktop Client أو Service Account مع صلاحيات IAM مناسبة.
- لمهام Firebase Admin: Service Account JSON أو Application Default Credentials.

Firebase Admin SDK مخصص لبيئة الخادم الموثوقة، ولا تضع مفتاح Service Account داخل تطبيق Android أو iOS أو كود المتصفح.

## التثبيت على Termux

```bash
pkg update && pkg upgrade -y
pkg install nodejs-lts git -y
npm install -g firebase-tools
```

بعد رفع هذا المستودع إلى GitHub:

```bash
npm install -g github:YOUR_GITHUB_USERNAME/firebase-arsenal
```

أو ثبّت المكتبة داخل مشروع قائم:

```bash
npm install github:YOUR_GITHUB_USERNAME/firebase-arsenal
```

استبدل `YOUR_GITHUB_USERNAME` باسم حسابك، وغيّر اسم المستودع في الرابط إذا اخترت اسمًا مختلفًا.

## الإعداد الأولي لمرة واحدة

### أ) إعداد Google OAuth لإدارة الحساب والمشاريع

1. افتح [Google Cloud Console – APIs & Services](https://console.cloud.google.com/apis/library).
2. اختر مشروعًا تستخدمه لإعداد OAuth، أو أنشئ مشروعًا مخصصًا لأدواتك.
3. فعّل **Firebase Management API** و **Cloud Resource Manager API** في ذلك المشروع.
4. من **Google Auth Platform** أكمل إعداد شاشة الموافقة OAuth، واجعل نوع التطبيق **Desktop app** عند إنشاء OAuth Client ID.
5. احتفظ بقيمة Client ID وClient Secret. لا ترفع ملفات الاعتماد أو الرموز إلى GitHub.
6. في Termux عرّف المتغيرين:

```bash
export GOOGLE_OAUTH_CLIENT_ID='YOUR_DESKTOP_CLIENT_ID'
export GOOGLE_OAUTH_CLIENT_SECRET='YOUR_DESKTOP_CLIENT_SECRET'
```

ثم سجّل الدخول:

```bash
fbx auth login
```

ستظهر وصلة Google. افتحها من المتصفح على الهاتف، وافق على الصلاحيات، ثم ارجع إلى Termux. يحفظ البرنامج بيانات OAuth محليًا في:

```text
~/.config/firebase-arsenal/google-oauth.json
```

ويحاول جعل صلاحيات الملف `600`. لتغيير مكان التخزين استخدم `FIREBASE_ARSENAL_OAUTH_PATH`.

```bash
fbx auth status
fbx auth logout
```

**مهم:** يجب أن يكون حساب Google مسموحًا له باستخدام OAuth app. إذا كانت شاشة الموافقة في وضع Testing، أضف حسابك إلى Test users. إنشاء المشاريع يحتاج صلاحية `resourcemanager.projects.create` على مستوى المؤسسة أو المجلد المناسب أو أي parent مسموح؛ وتفعيل Firebase يحتاج صلاحيات مثل `firebase.projects.update` و`serviceusage.services.enable`. تفعيل API وحده لا يمنح صلاحيات IAM.

### ب) إعداد Service Account لخدمات Firebase داخل مشاريعك

1. افتح إعدادات مشروع Firebase ثم **Project settings → Service accounts**.
2. أنشئ مفتاحًا خاصًا لحساب خدمة مناسب، أو استخدم Service Account موجودًا بصلاحيات محدودة.
3. احفظ JSON في مسار خاص خارج مستودع Git.
4. عرّف المسار:

```bash
export GOOGLE_APPLICATION_CREDENTIALS="$HOME/.secrets/firebase-service-account.json"
```

يمكن كذلك تمرير `serviceAccountPath` صراحةً في الكود. لا تستخدم حساب خدمة واحدًا بصلاحيات Owner لكل شيء دون حاجة؛ امنحه أقل الأدوار المطلوبة.

**الفرق بين الطريقتين:** OAuth يتيح العمل باسم حساب Google للمشاريع التي يملك الحساب صلاحية إدارتها. Service Account هو هوية خادمية بصلاحيات IAM محددة، ويُستخدم أيضًا بواسطة Firebase Admin SDK. تسجيل OAuth لا يغني عن Service Account عند تهيئة Admin SDK.

## أوامر CLI

```bash
fbx --help
fbx doctor

# مشاريع Firebase التي لديك وصول إليها
fbx projects list

# كل مشاريع Google Cloud التي تسمح صلاحيات الحساب بعرضها
fbx projects cloud-list

# مشاريع Google Cloud المتاحة لإضافة Firebase إليها
fbx projects available

# إنشاء مشروع Google Cloud وإضافة Firebase إليه
fbx projects create my-new-project --name "My New Project" --add-firebase

# إضافة Firebase إلى مشروع Cloud موجود
fbx projects add-firebase EXISTING_PROJECT_ID

# عرض التطبيقات
fbx apps list --project PROJECT_ID --platform all

# إنشاء تطبيق Android
fbx apps create-android --project PROJECT_ID --package com.example.app --name "Example Android"

# إدارة SHA-1 / SHA-256
fbx apps sha-list FIREBASE_ANDROID_APP_ID --project PROJECT_ID
fbx apps sha-add FIREBASE_ANDROID_APP_ID --project PROJECT_ID --hash 'AA:BB:...' --type SHA_256

# تنزيل إعدادات تطبيق Android (استخدم appId الذي يبدأ عادةً بـ 1:...:android:...)
fbx apps android-config FIREBASE_ANDROID_APP_ID --project PROJECT_ID --out ./android/app/google-services.json

# تنزيل ملف iOS
fbx apps ios-config FIREBASE_IOS_APP_ID --project PROJECT_ID --out ./ios/GoogleService-Info.plist

# تنزيل إعدادات الويب
fbx apps web-config FIREBASE_WEB_APP_ID --project PROJECT_ID --out ./firebase-web-config.json

# نشر Hosting أو Functions أو Firestore Rules باستخدام Firebase CLI
fbx deploy hosting --project PROJECT_ID
fbx deploy functions --project PROJECT_ID
```

أمر حذف المشروع متاح لكنه خطير ويحذف مورد Google Cloud بالكامل بعد تأكيد كتابة Project ID:

```bash
fbx projects delete PROJECT_ID
```

## الاستخدام من أي مشروع Node.js

### 1) إدارة مشاريع Firebase وتنزيل google-services.json

```js
import { createFirebase } from 'firebase-arsenal';

// يستخدم OAuth المحفوظ عبر: fbx auth login
const firebase = await createFirebase();

const projects = await firebase.projects.listProjects();
console.log(projects.map((p) => p.projectId));

const androidApps = await firebase.projects.listApps('PROJECT_ID', 'android');
console.log(androidApps);

const config = await firebase.projects.downloadAndroidConfig(
  'PROJECT_ID',
  'FIREBASE_ANDROID_APP_ID',
  './android/app/google-services.json'
);
console.log('Saved:', config.path);
```

### 2) إنشاء مشروع وتفعيل Firebase وتسجيل Android App

```js
import { createFirebase } from 'firebase-arsenal';

const firebase = await createFirebase();

await firebase.projects.createCloudProject({
  projectId: 'my-new-project-123',
  displayName: 'My New Project'
});

await firebase.projects.addFirebase('my-new-project-123');

const app = await firebase.projects.createAndroidApp('my-new-project-123', {
  packageName: 'com.example.myapp',
  displayName: 'My Android App'
});

console.log('Firebase App ID:', app.appId);
await firebase.projects.downloadAndroidConfig(
  'my-new-project-123', app.appId, './google-services.json'
);
```

### 3) استخدام Firebase Admin داخل بوت Telegram أو WhatsApp أو خادم موقع

```js
import { createFirebase } from 'firebase-arsenal';

const firebase = await createFirebase({
  projectId: process.env.FIREBASE_PROJECT_ID,
  serviceAccountPath: process.env.GOOGLE_APPLICATION_CREDENTIALS,
  databaseURL: process.env.FIREBASE_DATABASE_URL,
  storageBucket: process.env.FIREBASE_STORAGE_BUCKET
});

await firebase.initializeAdmin();

// Firestore
const db = firebase.firestore();
const userRef = await db.collection('users').add({
  name: 'Example User',
  createdAt: new Date()
});

// Firebase Authentication
const user = await firebase.admin.createUser({
  email: 'user@example.com',
  password: 'use-a-secure-password'
});

// FCM
await firebase.admin.sendMessage({
  notification: { title: 'Hello', body: 'Message from the server' },
  topic: 'announcements'
});

console.log({ documentId: userRef.id, uid: user.uid });
```

بعد `initializeAdmin()` يمكن الوصول مباشرة إلى كائنات SDK الأصلية:

```js
firebase.auth();
firebase.firestore();
firebase.database();
firebase.storage();
firebase.bucket();
firebase.messaging();
firebase.remoteConfig();
firebase.appCheck();
```

هذا يترك لك واجهات Firebase الرسمية كاملة بدل أن تحاول المكتبة إعادة اختراع كل دالة في SDK.

## واجهة إدارة المشاريع المتاحة

```js
const api = firebase.projects;

await api.listProjects();
await api.listCloudProjects();
await api.listAvailableProjects();
await api.listAvailableProjects();
await api.getProject('PROJECT_ID');
await api.createCloudProject({ projectId: 'my-project-123', displayName: 'My Project' });
await api.addFirebase('PROJECT_ID');
await api.createAndroidApp('PROJECT_ID', { packageName: 'com.example.app' });
await api.listShaCertificates('PROJECT_ID', 'ANDROID_APP_ID');
await api.addShaCertificate('PROJECT_ID', 'ANDROID_APP_ID', { shaHash: 'AA:BB:...', certType: 'SHA_256' });
await api.createIOSApp('PROJECT_ID', { bundleId: 'com.example.ios' });
await api.createWebApp('PROJECT_ID', { displayName: 'My Web App' });
await api.getIamPolicy('PROJECT_ID');
await api.setIamPolicy('PROJECT_ID', policyObject);
await api.addGoogleAnalytics('PROJECT_ID', { analyticsAccountId: '123456789' });
```

`setIamPolicy` يستبدل سياسة IAM وفق الكائن الذي ترسله؛ اقرأ السياسة الحالية وادمج التغييرات قبل إرسالها لتجنب حذف صلاحيات موجودة دون قصد.

## حدود مهمة

- المكتبة لا تتجاوز سياسات Google أو حدود الحصص أو شروط الفوترة. بعض عمليات إنشاء المشاريع أو الخدمات تتطلب صلاحيات إضافية أو إعداد Billing يدويًا.
- Firebase Admin SDK يعمل من بيئة خادم موثوقة فقط. لا تستخدمه في APK أو React Native أو كود متصفح العميل.
- ملفات `google-services.json` و`GoogleService-Info.plist` هي إعدادات عميل وليست بديلًا عن قواعد الأمان. لا تضع Service Account JSON أو OAuth refresh token في تطبيق العميل أو المستودع.
- نشر Hosting/Functions/Rules يمرر الأمر إلى Firebase CLI المثبت بشكل منفصل (`firebase-tools`).
- هذه النسخة لا تدّعي تغطية كل منتج Google Cloud أو كل إعداد في Firebase Console. يمكن إضافة وحدات أخرى مع توثيق API وصلاحياتها واختبارها.

## اختبار وفحص

```bash
npm install
npm run check
npm test
```

## الروابط الرسمية

- [Firebase Management REST API](https://firebase.google.com/docs/projects/api/workflow_set-up-and-manage-project)
- [Firebase Admin SDK for Node.js](https://firebase.google.com/docs/admin/setup)
- [Firebase CLI](https://firebase.google.com/docs/cli)
- [Google Cloud Resource Manager API](https://cloud.google.com/resource-manager/docs)

## License

MIT
