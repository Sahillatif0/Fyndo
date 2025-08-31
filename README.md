# Fyndo - QR Item Registration App

A modern React Native app built with Expo for registering and managing items through QR code scanning.

## 🎨 Design & Theme

The app follows a **soft orange, white, beige, and black/grey accent** color palette inspired by pet care aesthetics:

- **Primary**: Orange (#F97316)
- **Background**: Light gray (#F9FAFB)
- **Cards**: White with subtle shadows
- **Text**: Dark gray (#1F2937) for primary text, lighter grays for secondary
- **Accents**: Orange tints and highlights

## 🏗️ Tech Stack

- **Framework**: Expo (React Native)
- **State Management**: Zustand
- **Backend**: Firebase (Firestore + Firebase Auth)  
   (Avatars stored as small base64 strings in Firestore; Firebase Storage not used to avoid extra costs.)
- **Styling**: NativeWind (Tailwind CSS for React Native)
- **Navigation**: React Navigation (Bottom Tabs + Stack)
- **QR Scanning**: Expo BarcodeScanner
- **Charts**: React Native Chart Kit

## 🔧 Setup & Configuration

### Environment Variables

This app uses Firebase for backend services. You'll need to set up environment variables:

1. **Copy the example file**:
   ```bash
   cp .env.example .env
   ```

2. **Configure Firebase credentials** in `.env`:
   ```env
   EXPO_PUBLIC_FIREBASE_API_KEY=your_api_key_here
   EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
   EXPO_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
   # EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.appspot.com (not required now; Storage removed)
   EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
   EXPO_PUBLIC_FIREBASE_APP_ID=your_app_id
   EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID=your_measurement_id
   ```

3. **Get Firebase credentials**:
   - Create a project at [Firebase Console](https://console.firebase.google.com/)
   - Add a web app to your project
   - Copy the configuration values to your `.env` file

**Note**: In Expo, environment variables must be prefixed with `EXPO_PUBLIC_` to be accessible in the app.

## 📱 Features Implemented

### ✅ Authentication
- Firebase Authentication with email/password
- Beautiful onboarding screens with pet-themed design
- Auto-login persistence
- Profile management

### ✅ Navigation System
- Bottom tab navigation (Home, Items, Stats, Profile)
- Clean, minimal design with orange accents
- Proper screen organization

### ✅ Dashboard (Home Screen)
- Welcome message with user info
- Quick action buttons
- Statistics overview
- Recent items display
- Floating action button for QR scanning

### ✅ QR Scanner
- Camera permission handling
- Visual scanning interface with overlay
- Manual entry option
- Scanned data processing

### ✅ Item Management
- Detailed item registration form
- Category selection
- Image upload placeholder
- Item storage in Zustand store

### ✅ Items List
- Grid/list view of registered items
- Beautiful card design matching theme
- Empty state with call-to-action
- Item details navigation

### ✅ Statistics Page
- Total items scanned
- Category distribution (pie chart)
- Scan activity over time (line chart)
- Clean data visualization

### ✅ Profile Management
- User profile editing
- Account settings
- Logout functionality
- Modern card-based layout

## 📁 Project Structure

```
├── config/
│   └── firebase.ts                 # Firebase configuration
├── navigation/
│   ├── TabNavigator.tsx            # Bottom tab navigation
│   ├── AppNavigator.tsx            # Stack navigation for modals
│   └── index.ts                    # Navigation exports
├── screens/
│   ├── auth/
│   │   └── AuthScreen.tsx          # Login/signup screen
│   ├── HomeScreen.tsx              # Dashboard with quick actions
│   ├── MyStickersScreen.tsx        # User's registered items
│   ├── ScanScreen.tsx              # QR code scanner for lost & found
│   ├── StatsScreen.tsx             # Statistics dashboard
│   ├── ProfileScreen.tsx           # User profile management
│   ├── ItemDetailsScreen.tsx       # Item details and editing
│   ├── RegisterItemScreen.tsx      # QR sticker registration
│   ├── ChatScreen.tsx              # Owner contact interface
│   ├── QRTestScreen.tsx            # QR testing utility
│   └── index.ts                    # Screen exports
├── store/
│   └── index.ts                    # Zustand stores
├── components/
│   ├── Container.tsx               # Layout component
│   ├── EditScreenInfo.tsx          # Info component
│   └── ScreenContent.tsx           # Screen wrapper
├── App.tsx                         # Main app component
└── global.css                      # Global styles
```

## 🔧 Setup Instructions

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Firebase
1. Create a Firebase project at https://console.firebase.google.com
2. Enable Authentication (Email/Password)
3. Create a Firestore database
4. Update `config/firebase.ts` with your Firebase configuration

### 3. Run the App
```bash
npx expo start
```

## 🔥 Firebase Configuration

Update the `firebaseConfig` object in `config/firebase.ts`:

```typescript
const firebaseConfig = {
  apiKey: "your-api-key",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project-id",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "your-sender-id",
  appId: "your-app-id"
};
```

## 📊 Firestore Structure

```
users/{userId}/
├── profile/
│   ├── displayName: string
│   ├── email: string
│   ├── photoURL: string
│   └── createdAt: timestamp
└── items/{itemId}/
    ├── qrCode: string
    ├── name: string
    ├── category: string
    ├── description: string
    ├── notes: string
    ├── images: array
    ├── createdAt: timestamp
    └── updatedAt: timestamp
```

## 🎯 Next Steps

### Phase 2 Features:
- [ ] Connect item management to Firestore
- [ ] (Optional) Switch avatar storage to Firebase Storage (currently inline base64 in Firestore)
- [ ] Add search and filtering for items
- [ ] Push notifications
- [ ] Offline support
- [ ] Export data functionality
- [ ] Advanced statistics and analytics

### Phase 3 Features:
- [ ] Share items with other users
- [ ] QR code generation for items
- [ ] Barcode scanning support
- [ ] Categories customization
- [ ] Dark mode support
- [ ] Multi-language support

## 🚀 Development

The app is fully functional with:
- ✅ Modern UI matching the design reference
- ✅ Complete navigation system
- ✅ Authentication flow
- ✅ Local state management
- ✅ QR scanner integration
- ✅ Statistics and charts
- ✅ Responsive design

Ready for Firebase integration and deployment!
