import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  StatusBar,
  Platform,
  Modal,
  Pressable,
  Animated,
  PanResponder,
  useWindowDimensions,
  ActivityIndicator,
  KeyboardAvoidingView,
  Image,
  Linking,
  RefreshControl,
  Switch,
  Keyboard,
  Dimensions,
  Easing,
  Alert,
  NativeModules,
  AppState,
  LayoutAnimation,
  Vibration,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { SvgXml, Defs, LinearGradient, Stop, Rect, Circle, Path, RadialGradient, Text as SvgText } from 'react-native-svg';
import { signInWithBrowser, getStoredToken, signOut } from './auth';
import {
  loadAll,
  markThreadRead,
  markAllRead,
  createRepo,
  starRepo,
  unstarRepo,
  fetchOrgs,
  fetchGists,
  AuthError,
  ApiError,
} from './github';

const C = {
  bg: '#000000',
  card: '#101010',
  gray: '#262626',
  grayHi: '#363636',
  btn: '#3a3a3a',
  btnHi: '#575757',
  text: '#ececec',
  soft: '#c4c4c4',
  muted: '#8a8a8a',
  dim: '#5c5c5c',
};

const SQ = 12;

const GLASS = {
  shadowColor: '#000',
  shadowOpacity: 0.4,
  shadowRadius: 4,
  shadowOffset: { width: 0, height: 2 },
  elevation: 3,
};

let SafeAreaLib = null;
try {
  SafeAreaLib = require('react-native-safe-area-context');
} catch (e) {
  SafeAreaLib = null;
}
let BlurLib = null;
try {
  BlurLib = require('expo-blur');
} catch (e) {
  BlurLib = null;
}
const BlurView = BlurLib && BlurLib.BlurView ? BlurLib.BlurView : null;
const BlurTarget = BlurLib && BlurLib.BlurTargetView ? BlurLib.BlurTargetView : null;
const BUTTON_NAV_MIN = 32;
let BOTTOM_EXTRA = 0;
const BottomExtraContext = React.createContext(0);
const TOP_INSET = Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 44;
const HeaderInsetContext = React.createContext(0);
const useInsets = SafeAreaLib && SafeAreaLib.useSafeAreaInsets ? SafeAreaLib.useSafeAreaInsets : () => null;
function InsetBridge({ children }) {
  const insets = useInsets();
  const b = insets ? insets.bottom : 0;
  const extra = Platform.OS === 'android' && b >= BUTTON_NAV_MIN ? Math.round(b) : 0;
  BOTTOM_EXTRA = extra;
  return <BottomExtraContext.Provider value={extra}>{children}</BottomExtraContext.Provider>;
}

let CUR_LANG = 'hu';
const LangContext = React.createContext({ lang: 'hu', pref: 'system', setPref: () => {} });
const useLang = () => React.useContext(LangContext);

const DepthContext = React.createContext({ on: true, set: () => {} });
const FluidContext = React.createContext({ on: true, set: () => {} });
let FLUID_ON = true;
const moveTo = (val, cfg) =>
  FLUID_ON
    ? Animated.spring(val, cfg)
    : Animated.timing(val, {
        toValue: cfg.toValue,
        duration: 160,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: !!cfg.useNativeDriver,
      });
const FLAT_SHADOW = { shadowOpacity: 0, shadowRadius: 0, elevation: 0 };

const deviceLang = () => {
  let loc = '';
  try {
    if (Platform.OS === 'ios') {
      const st = NativeModules.SettingsManager && NativeModules.SettingsManager.settings;
      loc = (st && (st.AppleLocale || (st.AppleLanguages && st.AppleLanguages[0]))) || '';
    } else {
      loc = (NativeModules.I18nManager && NativeModules.I18nManager.localeIdentifier) || '';
    }
    if (!loc && typeof Intl !== 'undefined') {
      loc = Intl.DateTimeFormat().resolvedOptions().locale || '';
    }
  } catch (e) {
    loc = '';
  }
  return String(loc).toLowerCase().startsWith('hu') ? 'hu' : 'en';
};

const EN = {
  'Főoldal': 'Home',
  'Repók': 'Repos',
  'Repó': 'Repos',
  'Értesítések': 'Notifications',
  'Mind': 'All',
  'Saját': 'Mine',
  'Csillagozott': 'Starred',
  'Privát': 'Private',
  'Publikus': 'Public',
  'Neked': 'For you',
  'Felkapott': 'Trending',
  'Tevékenység': 'Activity',
  'Minden nyelv': 'All languages',
  'csillagozta': 'starred',
  'forkolta': 'forked',
  'létrehozta a repót': 'created the repository',
  'nyilvánossá tette': 'made public',
  'új kiadást publikált itt:': 'published a release in',
  'Azok tevékenysége, akiket követsz, és a figyelt repók.': 'Activity from people you follow and repos you watch.',
  'A kiválasztott időszak legtöbb csillagot kapó új repói.': 'The most-starred new repos of the selected period.',
  'Még nincs friss kiadás. Csillagozz vagy figyelj repókat, és itt jelennek meg az új kiadásaik.': 'No recent releases yet. Star or watch repos and their new releases will show up here.',
  'új kiadás': 'new release',
  'Figyelt': 'Watching',
  'Figyelés': 'Watch',
  'Leállítás': 'Unwatch',
  'Kicsillagozás': 'Unstar',
  'Nem sikerült módosítani a figyelést.': 'Could not change watching.',
  'Ehhez a GitHub-bejelentkezésnek kell a „notifications” vagy a „repo” jogosultság.': 'This needs the "notifications" or "repo" scope on your GitHub sign-in.',
  'Figyelés leállítása': 'Stop watching',
  'Gyakran nézett': 'Often viewed',
  'Jelentkezz be a GitHub-fiókoddal a tevékenységedhez.': 'Sign in with your GitHub account to see your activity.',
  'Új': 'New',
  'új': 'new',
  'Mobil': 'Mobile',
  'Említés': 'Mentions',
  'Csillagozott repók': 'Starred repos',
  'Szervezetek': 'Organizations',
  'Gist-ek': 'Gists',
  'Beállítások': 'Settings',
  'Névjegy': 'About',
  'Üzenőfal': 'Announcements',
  'Frissítés': 'Update',
  'Kilépés': 'Sign out',
  'Kilépsz?': 'Sign out?',
  'Újra be kell majd jelentkezned a GitHub-fiókoddal.': 'You will need to sign in with your GitHub account again.',
  'Követő': 'Followers',
  'Követett': 'Following',
  'Fiók beállításai': 'Account settings',
  'Értesítési beállítások': 'Notification settings',
  'Engedélyezett alkalmazások': 'Authorized apps',
  'Keresés a repóid között': 'Search your repos',
  'Böngéssz a projektek között': 'Browse projects',
  'Nincs találat.': 'No results.',
  'Nincs itt semmi.': 'Nothing here.',
  'Kész': 'Done',
  'Visszaállítás': 'Restore',
  'A fordítás nem sikerült. Érintsd meg az újrapróbáláshoz.': 'Translation failed. Tap to try again.',
  'Fontos': 'Important',
  'Nem fontos': 'Not important',
  'Nincs még repód.': "You don't have any repos yet.",
  'Még nincs gist-ed.': "You don't have any gists yet.",
  'Nem vagy tagja egy szervezetnek sem.': "You're not a member of any organization.",
  'Csillagozva': 'Starred',
  'Csillag': 'Star',
  'csillag': 'stars',
  'frissítve': 'updated',
  'Időszak': 'Period',
  'Szűrők': 'Filters',
  'Kész': 'Done',
  'Nyelv': 'Language',
  'Alaphelyzet': 'Reset',
  'Fejlesztők': 'Developers',
  'Témák': 'Topics',
  'Gyűjtemények': 'Collections',
  'ezen a héten': 'this week',
  'ebben a hónapban': 'this month',
  'Készítők': 'Built by',
  'Vissza': 'Back',
  'Még nem csillagoztál egy repót sem.': "You haven't starred any repos yet.",
  'Az általad csillagozott repók.': 'Repos you have starred.',
  'Az általad csillagozott repók tulajdonosai.': 'Owners of the repos you have starred.',
  'Ebben a hónapban': 'This month',
  'A kiválasztott időszakban indult, legtöbb csillagot gyűjtő repók.': 'Repos created in the selected period that gathered the most stars.',
  'A felkapott repók mögött álló fejlesztők és szervezetek.': 'Developers and organizations behind the trending repos.',
  'A GitHub kiemelt témái.': "GitHub's featured topics.",
  'Válogatások egy-egy témában.': 'Hand-picked repos on a single theme.',
  'Jelentkezz be a GitHub-fiókoddal, hogy böngészhess.': 'Sign in with your GitHub account to browse.',
  'Gépi tanulás': 'Machine learning',
  'Neurális hálók, adatfeldolgozás és MI-eszközök.': 'Neural networks, data processing and AI tools.',
  'Mobilfejlesztés': 'Mobile development',
  'React Native, Flutter, Expo és natív appok.': 'React Native, Flutter, Expo and native apps.',
  'Játékfejlesztés': 'Game development',
  'Játékmotorok, eszközök és kész játékok.': 'Game engines, tools and finished games.',
  'Biztonság': 'Security',
  'Titkosítás, sérülékenységvizsgálat és védelem.': 'Encryption, vulnerability scanning and protection.',
  'Fejlesztői eszközök': 'Developer tools',
  'Parancssori és szerkesztői eszközök a mindennapokra.': 'Command-line and editor tools for everyday work.',
  'Adatvizualizáció': 'Data visualization',
  'Diagramkönyvtárak és vizualizációs keretrendszerek.': 'Chart libraries and visualization frameworks.',
  'Magyar projektek': 'Hungarian projects',
  'Magyar fejlesztők és magyar vonatkozású repók.': 'Hungarian developers and Hungary-related repos.',
  'Első hozzájárulásokhoz': 'For first contributions',
  'Népszerű repók kezdőknek szánt feladatokkal.': 'Popular repos with beginner-friendly issues.',
  'hozzászólás': 'comment',
  'review kérés': 'review request',
  'hozzád rendelték': 'assigned to you',
  'követett': 'watching',
  'megemlítés': 'mention',
  'állapotváltozás': 'state change',
  'meghívás': 'invitation',
  'biztonsági riasztás': 'security alert',
  'csapat megemlítése': 'team mention',
  'te nyitottad': 'you opened it',
  'tegnap': 'yesterday',
  'most': 'just now',
  'ma': 'today',
  'publikus': 'public',
  'titkos': 'secret',
  'Ma': 'Today',
  'Ezen a héten': 'This week',
  'Ez a hét': 'This week',
  'Ebben a hónapban': 'This month',
  'Ez a hónap': 'This month',
  'Idén': 'This year',
  'Ez az év': 'This year',
  'Legújabb': 'Latest',
  'Előzetes': 'Pre-release',
  'Piszkozat': 'Draft',
  'Kiadások': 'Releases',
  'Kiadás': 'Release',
  'Fájlok': 'Files',
  'Forráskód (zip)': 'Source code (zip)',
  'Forráskód (tar.gz)': 'Source code (tar.gz)',
  'TÖBBI KIADÁS': 'OTHER RELEASES',
  'Szerkesztés': 'Editing',
  'Megnyitás GitHubon': 'Open on GitHub',
  'Commit üzenet': 'Commit message',
  'Tartalom': 'Content',
  'Mentés…': 'Saving…',
  'Mentés a GitHubra': 'Save to GitHub',
  'Előnézet': 'Preview',
  'Forrás': 'Source',
  'Ez a fájl túl hosszú az appban való szerkesztéshez.': 'This file is too long to edit in the app.',
  'Ez a mappa üres.': 'This folder is empty.',
  'A fájl túl nagy az előnézethez.': 'The file is too large to preview.',
  'Ez a fájl nem szöveges, nem jeleníthető meg.': 'This file is not text and cannot be displayed.',
  'A fájl eleje látszik.': 'Only the beginning of the file is shown.',
  'Elveted a módosításokat?': 'Discard your changes?',
  'A nem mentett változtatások elvesznek.': 'Unsaved changes will be lost.',
  'Mégse': 'Cancel',
  'Elvetés': 'Discard',
  'Megnyitás': 'Open',
  'Bezár': 'Close',
  'SVG kép': 'SVG image',
  'A kép nem tölthető be': 'The image could not be loaded',
  'Részletek': 'Details',
  'Új repó': 'New repo',
  'Repó neve': 'Repo name',
  'Leírás (nem kötelező)': 'Description (optional)',
  'Privát repó': 'Private repo',
  'Létrehozás': 'Create',
  'Adj nevet a repónak.': 'Give the repo a name.',
  'Üdv!': 'Welcome!',
  'Lépj be a GitHub-fiókoddal.': 'Sign in with your GitHub account.',
  'Bejelentkezés GitHubbal': 'Sign in with GitHub',
  'Belépés fejlesztőként': 'Sign in as developer',
  'Belép': 'Sign in',
  'Nem sikerült a bejelentkezés. Próbáld újra.': 'Sign-in failed. Please try again.',
  'Nem sikerült a bejelentkezés. Ellenőrizd az internetkapcsolatot.': 'Sign-in failed. Check your internet connection.',
  'Lejárt a bejelentkezés.': 'Your sign-in has expired.',
  'Nem sikerült betölteni. Húzd lefelé a frissítéshez.': 'Could not load. Pull down to refresh.',
  'Nem sikerült betölteni az adatokat. Húzd lefelé a frissítéshez.': 'Could not load your data. Pull down to refresh.',
  'Nem sikerült a csillagozás. Húzd lefelé a frissítéshez.': 'Could not update the star. Pull down to refresh.',
  'Nem sikerült betölteni.': 'Could not load.',
  'Nem sikerült betölteni. Ellenőrizd az internetkapcsolatot.': 'Could not load. Check your internet connection.',
  'Nem található (vagy privát, és nincs hozzáférésed).': 'Not found (or private, and you do not have access).',
  'A GitHub átmenetileg korlátozta a kéréseket. Próbáld később.': 'GitHub has temporarily limited requests. Try again later.',
  'Ilyen nevű repód már van, vagy érvénytelen a név.': 'You already have a repo with that name, or the name is invalid.',
  'Nem sikerült létrehozni a repót.': 'Could not create the repo.',
  'A fájl közben megváltozott a GitHubon. Lépj ki, nyisd meg újra, és szerkeszd újra.': 'The file changed on GitHub in the meantime. Go back, reopen it and edit it again.',
  'Nincs írási jogod ehhez a repóhoz (vagy a belépési token nem engedi a módosítást).': 'You do not have write access to this repo (or your sign-in token does not allow changes).',
  'Nem sikerült menteni. Ellenőrizd az internetkapcsolatot.': 'Could not save. Check your internet connection.',
  'Kártyatárca vonalkód-olvasóval és húzós gombokkal': 'Card wallet with a barcode scanner and swipe buttons',
  'Egy app minden eszközhöz: számítógép, óra, fülhallgató': 'One app for all your devices: computer, watch, earbuds',
  'Saját GitHub-kliens telefonra': 'My own GitHub client for phones',
  'Író app könyvespolccal regényekhez és versekhez': 'Writing app with a bookshelf for novels and poems',
  'Platform univerzális natív appok készítéséhez Reacttel': 'Platform for building universal native apps with React',
  'Keretrendszer natív appokhoz Reacttel': 'Framework for native apps with React',
  'Animációs könyvtár React Native-hez': 'Animation library for React Native',
  'Platform univerzális natív appokhoz': 'Platform for universal native apps',
  'Meta nyílt forráskódú projektjei': "Meta's open-source projects",
  'PocketBase kliens React Native-hez, offline szinkronnal és típusokkal.': 'PocketBase client for React Native with offline sync and types.',
  'Moduláris jegyzetelő alkalmazás helyi tárolással és titkosítással.': 'Modular note-taking app with local storage and encryption.',
  'Minimalista időzítő és fókusz app, reklám és fiók nélkül.': 'Minimalist timer and focus app, with no ads and no account.',
  'Magyar hivatali űrlapok kitöltése parancssorból.': 'Fill in Hungarian government forms from the command line.',
  'Gyors, kicsi diagramkönyvtár, függőségek nélkül.': 'Fast, tiny charting library with no dependencies.',
  'Nyílt forráskódú helyi zenelejátszó, szép felülettel.': 'Open-source local music player with a nice interface.',
  'Fájlszinkron több eszköz között, szerver nélkül.': 'File sync between multiple devices, no server needed.',
  'Weboldal-adatgyűjtő eszközkészlet kezdőknek.': 'Web scraping toolkit for beginners.',
  'Kézmozdulatok és animációk React Native-hez, példákkal.': 'Gestures and animations for React Native, with examples.',
  'Vonalkód-olvasó nem találja a kamerát Androidon': 'Barcode scanner cannot find the camera on Android',
  'Eszközlista betöltési hiba': 'Device list loading error',
  'Kártyák rendezése húzással': 'Reordering cards by dragging',
  'Új fájl': 'New file',
  'Új mappa': 'New folder',
  'Új kiadás': 'New release',
  'Új fájl létrehozása': 'Create new file',
  'Új mappa létrehozása': 'Create new folder',
  'Új kiadás létrehozása': 'Create new release',
  'Fájlok feltöltése': 'Upload files',
  'Fájl neve': 'File name',
  'Mappa neve': 'Folder name',
  'Bővebb leírás (nem kötelező)': 'Extended description (optional)',
  'Commit közvetlenül ide:': 'Commit directly to:',
  'Commit változtatások': 'Commit changes',
  'Feltöltés': 'Uploading',
  'Koppints a fájlok kiválasztásához': 'Tap to choose your files',
  'Legfeljebb 100 fájl, egyenként legfeljebb 25 MB.': 'Up to 100 files, 25 MB each.',
  'Válassz ki legalább egy fájlt.': 'Choose at least one file.',
  'Adj meg egy fájlnevet.': 'Enter a file name.',
  'Adj meg egy mappanevet.': 'Enter a folder name.',
  'Érvénytelen név (nem lehet üres, . vagy .. rész, és nem kezdődhet vagy végződhet /-rel).': 'Invalid name (no empty, . or .. parts, and it cannot start or end with /).',
  'Ilyen nevű fájl már létezik ezen az útvonalon.': 'A file with that name already exists at this path.',
  'Az ág közben megváltozott a GitHubon. Próbáld újra.': 'The branch changed on GitHub in the meantime. Try again.',
  'A GitHub nem tárol üres mappát, ezért egy .gitkeep fájl kerül bele.': 'GitHub does not store empty folders, so a .gitkeep file is added inside.',
  'Egy vagy több fájl túl nagy (vagy túl sok a fájl), ezeket kihagytam.': 'One or more files were too large (or there were too many), so they were skipped.',
  'Fájlok kiválasztásához telepítsd az expo-document-picker csomagot.': 'Install the expo-document-picker package to choose files.',
  'Nem sikerült a fájlok kiválasztása.': 'Could not choose the files.',
  'Tag': 'Tag',
  'Adj meg egy taget.': 'Enter a tag.',
  'A tag nem tartalmazhat szóközt.': 'A tag cannot contain spaces.',
  'Ha a tag még nem létezik, közzétételkor létrejön ezen az ágon:': 'If the tag does not exist yet, it is created on publish from:',
  'Kiadás címe': 'Release title',
  'Leírás': 'Description',
  'Kiadási jegyzetek generálása': 'Generate release notes',
  'Nem sikerült a jegyzetek generálása.': 'Could not generate release notes.',
  'Mi változott ebben a kiadásban?': 'Describe this release',
  'Fájlok csatolása': 'Attach files',
  'Képek': 'Photos',
  'Képek kiválasztása': 'Choose photos',
  'Képek kiválasztásához telepítsd az expo-image-picker csomagot.': 'Install the expo-image-picker package to choose photos.',
  'Nem sikerült a képek kiválasztása.': 'Could not choose the photos.',
  'Nincs engedély a fotókhoz. Engedélyezd a beállításokban.': 'No access to your photos. Allow it in Settings.',
  'Demó mód: a módosítások csak az app bezárásáig maradnak meg.': 'Demo mode: changes only last until the app is closed.',
  'Előzetes kiadás': 'Set as a pre-release',
  'Legújabb kiadás': 'Set as the latest release',
  'Kiadás közzététele': 'Publish release',
  'Piszkozat mentése': 'Save draft',
  'Kiadás szerkesztése': 'Edit release',
  'Keresés az összes repó között': 'Search all repos',
  'Keresés a GitHub összes repója között': 'Searching all of GitHub',
  'Találat': 'Result',
  'Több betöltése': 'Load more',
  'Nincs még publikus repó.': 'No public repos yet.',
  'Szervezet': 'Organization',
  'Módosítások mentése': 'Save changes',
  'Kiadás törlése': 'Delete release',
  'Kiadás törlése?': 'Delete this release?',
  'A kiadás véglegesen törlődik. A tag megmarad.': 'The release will be deleted permanently. The tag is kept.',
  'Fájl törlése?': 'Delete file?',
  'Törlés': 'Delete',
  'Írás': 'Write',
  'Nincs mit előnézni.': 'Nothing to preview.',
  'Csatolt fájlok': 'Attached files',
  'Ilyen nevű fájl már csatolva van a kiadáshoz. Töröld előbb a régit.': 'A file with that name is already attached. Delete the old one first.',
  'A módosítások mentve, de egy fájl feltöltése nem sikerült. Próbáld újra.': 'Your changes were saved, but a file upload failed. Try again.',
  'félkövér': 'bold',
  'dőlt': 'italic',
  'kód': 'code',
  'szöveg': 'text',
  'lista elem': 'item',
  'Ilyen tagű kiadás már létezik, vagy érvénytelen a tag.': 'A release with this tag already exists, or the tag is invalid.',
  'A kiadás piszkozatként létrejött, de egy fájl feltöltése nem sikerült. Próbáld újra.': 'The release was created as a draft, but a file upload failed. Try again.',
  'Még nincs kiadás.': 'No releases yet.',
  'Fordítás…': 'Translating…',
  'Elveted a piszkozatot?': 'Discard the draft?',
  'Piszkozat mentése…': 'Saving draft…',
  'Piszkozat automatikusan mentve': 'Draft saved automatically',
  'A piszkozat automatikusan mentődik, amint megadsz egy taget.': 'The draft is saved automatically as soon as you enter a tag.',
  'Ilyen tagű kiadás már létezik, a piszkozat nem mentődött.': 'A release with this tag already exists, the draft was not saved.',
  'A piszkozat automatikus mentése nem sikerült.': 'Automatic draft saving failed.',
  'Feltöltés folyamatban': 'Upload in progress',
  'Ha most kilépsz, a még fel nem töltött fájlokat később újra ki kell választanod. A piszkozat megmarad.': 'If you leave now, files that have not finished uploading must be picked again later. The draft is kept.',
  'Maradok': 'Stay',
  'Kilépek': 'Leave',
  'hiba': 'error',
  'Cél ág (base)': 'Target branch (base)',
  'Forrás ág (compare)': 'Source branch (compare)',
  'felhasználó:ág-neve': 'user:branch-name',
  'Forkból nyitsz pull requestet: add meg felhasználónév:ág formában.': 'Opening a pull request from a fork: enter it as username:branch.',
  'Nem hasonlítható össze a két ág (nem létező ág?).': 'The two branches can’t be compared (does the branch exist?).',
  'Nincs mit egyesíteni: a két ág megegyezik.': 'Nothing to merge: the two branches are identical.',
  'fájl': 'files',
  'Cím': 'Title',
  'Mit változtat ez a pull request?': 'What does this pull request change?',
  'Írd le a problémát vagy az ötletet…': 'Describe the problem or idea…',
  'Címkék': 'Labels',
  'Hozzám rendelem': 'Assign to me',
  'Piszkozat pull request': 'Draft pull request',
  'Pull request létrehozása': 'Create pull request',
  'Issue létrehozása': 'Create issue',
  'Új pull request': 'New pull request',
  'Új issue': 'New issue',
  'Új hozzászólás': 'New comment',
  'Hozzászólás szerkesztése': 'Edit comment',
  'Review leadása': 'Submit review',
  'Hozzászólás': 'Comment',
  'Review elküldése': 'Submit review',
  'Mentés': 'Save',
  'Újranyitás hozzászólással': 'Reopen with comment',
  'Újranyitás': 'Reopen',
  'Lezárás hozzászólással': 'Close with comment',
  'Lezárás': 'Close',
  'Jóváhagyás': 'Approve',
  'Változtatás kérése': 'Request changes',
  'A saját pull requestedet nem hagyhatod jóvá, és változtatást sem kérhetsz rajta.': 'You can’t approve your own pull request or request changes on it.',
  'Üzenet': 'Message',
  'Szöveg': 'Text',
  'Írj valamit…': 'Write something…',
  'Lezárás oka': 'Reason for closing',
  'Befejezett': 'Completed',
  'Nem tervezett': 'Not planned',
  'Írj valamit a hozzászólás elé.': 'Write something first.',
  'A hozzászólás nem lehet üres.': 'The comment can’t be empty.',
  'Adj meg egy címet.': 'Enter a title.',
  'Válaszd ki a forrás ágat.': 'Choose the source branch.',
  'Ehhez a review-hoz írj egy üzenetet is.': 'Add a message to this review.',
  'Pull request egyesítése': 'Merge pull request',
  'Egyesítés módja': 'Merge method',
  'Commit címe': 'Commit title',
  'Commit leírása': 'Commit description',
  'Opcionális': 'Optional',
  'Egyesítés megerősítése': 'Confirm merge',
  'Címkék és hozzárendeltek': 'Labels and assignees',
  'Ebben a repóban még nincs címke.': 'This repo has no labels yet.',
  'Hozzárendeltek': 'Assignees',
  'Nincs jogod ehhez (vagy a belépési token nem engedi).': 'You don’t have permission (or the sign-in token doesn’t allow it).',
  'Nem található, vagy nincs jogod hozzá.': 'Not found, or you don’t have access.',
  'Ebben a repóban ki van kapcsolva az issues.': 'Issues are disabled in this repo.',
  'A GitHub elutasította a kérést.': 'GitHub rejected the request.',
  'Ez most nem lehetséges.': 'This isn’t possible right now.',
  'Közben megváltozott. Frissítsd az oldalt.': 'It changed in the meantime. Refresh the page.',
  'Nem sikerült. Ellenőrizd az internetkapcsolatot.': 'Failed. Check your internet connection.',
  'Egyesítve': 'Merged',
  'Lezárva': 'Closed',
  'Nyitott': 'Open',
  'Értesítés': 'Notification',
  'Szerző': 'Author',
  'Tulajdonos': 'Owner',
  'Közreműködő': 'Collaborator',
  'Hozzájáruló': 'Contributor',
  'szerkesztve': 'edited',
  'Nincs leírás megadva.': 'No description provided.',
  'Készen áll az egyesítésre.': 'Ready to merge.',
  'Nem minden ellenőrzés sikeres, de egyesíthető.': 'Not all checks passed, but it can be merged.',
  'Az egyesítést blokkolja valami (review vagy kötelező ellenőrzés).': 'Merging is blocked (a review or required check is missing).',
  'Az ág le van maradva a cél ágtól.': 'The branch is behind the target branch.',
  'Merge-ütközés van, ezt a GitHubon kell feloldani.': 'There are merge conflicts; resolve them on GitHub.',
  'Ez egy piszkozat, a GitHubon tedd véglegessé.': 'This is a draft; mark it as ready on GitHub.',
  'Az állapot ellenőrzése folyamatban…': 'Checking the status…',
  'Egyesítés…': 'Merge…',
  'Ág frissítése': 'Update branch',
  'Ág törlése': 'Delete branch',
  'Törlöd az ágat?': 'Delete the branch?',
  'Beszélgetés': 'Conversation',
  'Nem sikerült betölteni a fájlokat.': 'Couldn’t load the files.',
  'Nincs módosított fájl.': 'No changed files.',
  'Nincs megjeleníthető diff (bináris vagy túl nagy fájl).': 'No diff to show (binary or too large file).',
  'A diff eleje látszik.': 'Only the start of the diff is shown.',
  'A beszélgetés zárolva van.': 'The conversation is locked.',
  'Hozzászólás írása…': 'Write a comment…',
  'Törlöd a hozzászólást?': 'Delete the comment?',
  'Ez nem vonható vissza.': 'This can’t be undone.',
  'Visszavonás': 'Undo',
  'Módosítások visszavonása': 'Revert all changes',
  'Idézés': 'Quote reply',
  'Lezárt': 'Closed',
  'Lezárt / egyesített': 'Closed / merged',
  'Továbbiak betöltése': 'Load more',
};

const REL_UNIT = {
  'másodperce': 'second',
  'perce': 'minute',
  'órája': 'hour',
  'napja': 'day',
  'hete': 'week',
  'hónapja': 'month',
  'éve': 'year',
};
const EN_RULES = [
  [/^Olvasatlan \((\d+)\)$/, (m) => `Unread (${m[1]})`],
  [/^Fontos \((\d+)\)$/, (m) => `Important (${m[1]})`],
  [/^Kész \((\d+)\)$/, (m) => `Done (${m[1]})`],
  [/^\+(\d+) ma$/, (m) => `+${m[1]} today`],
  [/^(\d+) fájl$/, (m) => (m[1] === '1' ? '1 file' : `${m[1]} files`)],
  [/^(\d+) letöltés$/, (m) => (m[1] === '1' ? '1 download' : `${m[1]} downloads`)],
  [
    /^(\d+) (másodperce|perce|órája|napja|hete|hónapja|éve)$/,
    (m) => `${m[1]} ${REL_UNIT[m[2]]}${m[1] === '1' ? '' : 's'} ago`,
  ],
];

const tr = (s) => {
  if (CUR_LANG !== 'en' || typeof s !== 'string' || !s) return s;
  if (Object.prototype.hasOwnProperty.call(EN, s)) return EN[s];
  for (let i = 0; i < EN_RULES.length; i++) {
    const m = s.match(EN_RULES[i][0]);
    if (m) return EN_RULES[i][1](m);
  }
  if (s.indexOf('  ·  ') !== -1) return s.split('  ·  ').map(tr).join('  ·  ');
  return s;
};

const OCTOGIT_LOGO = require('./assets/icon.png');
// Háttér nélküli polip (átlátszó PNG) – a bejelentkezőben és a Flappy Octóban ezt használjuk, a kép teljes méretében
const OCTO_SPRITE = require('./assets/octo.png');
const OCTO_SPRITE_SRC = Image.resolveAssetSource(OCTO_SPRITE) || { width: 66, height: 53 };
const OCTO_SPRITE_RATIO = OCTO_SPRITE_SRC.height / OCTO_SPRITE_SRC.width;

const REPOS = [
  { id: 'r1', owner: 'octogit-demo', name: 'demo-wallet', desc: 'A demo project', lang: 'JavaScript', stars: 3, forks: 0, updated: '12 perce', isPrivate: false, scope: ['mine'] },
  { id: 'r2', owner: 'octogit-demo', name: 'demo-home', desc: 'A demo project', lang: 'JavaScript', stars: 0, forks: 0, updated: '3 órája', isPrivate: true, scope: ['mine'] },
  { id: 'r3', owner: 'octogit-demo', name: 'demo-client', desc: 'A demo project', lang: 'JavaScript', stars: 0, forks: 0, updated: '1 hete', isPrivate: true, scope: ['mine'] },
  { id: 'r4', owner: 'octogit-demo', name: 'demo-writer', desc: 'A demo project', lang: 'JavaScript', stars: 0, forks: 0, updated: '2 hete', isPrivate: true, scope: ['mine'] },
  { id: 'r5', owner: 'expo', name: 'expo', desc: 'Platform univerzális natív appok készítéséhez Reacttel', lang: 'TypeScript', stars: 46000, forks: 5200, updated: '1 órája', isPrivate: false, scope: ['starred'] },
  { id: 'r6', owner: 'facebook', name: 'react-native', desc: 'Keretrendszer natív appokhoz Reacttel', lang: 'C++', stars: 120000, forks: 24000, updated: 'tegnap', isPrivate: false, scope: ['starred'] },
  { id: 'r7', owner: 'software-mansion', name: 'react-native-reanimated', desc: 'Animációs könyvtár React Native-hez', lang: 'TypeScript', stars: 9000, forks: 1200, updated: '2 napja', isPrivate: false, scope: ['starred'] },
];

const MOCK_USER = { name: 'Demo User', login: 'octogit-demo', avatar: null, repos: 8, followers: 2, following: 5 };

const MOCK_ORGS = [
  { id: 'o1', title: 'expo', sub: 'Platform univerzális natív appokhoz', url: 'https://github.com/expo' },
  { id: 'o2', title: 'facebook', sub: 'Meta nyílt forráskódú projektjei', url: 'https://github.com/facebook' },
];
const MOCK_GISTS = [
  { id: 'g1', title: 'rn-gesture-minta.js', sub: 'publikus  ·  1 fájl  ·  2 napja', url: 'https://gist.github.com' },
  { id: 'g2', title: 'jegyzetek.md', sub: 'titkos  ·  1 fájl  ·  1 hete', url: 'https://gist.github.com' },
];
const SETTINGS_LINKS = [
  { id: 's1', title: 'Fiók beállításai', sub: 'github.com/settings/profile', url: 'https://github.com/settings/profile' },
  { id: 's2', title: 'Értesítési beállítások', sub: 'github.com/settings/notifications', url: 'https://github.com/settings/notifications' },
  { id: 's3', title: 'Engedélyezett alkalmazások', sub: 'github.com/settings/applications', url: 'https://github.com/settings/applications' },
];

const REPO_FILTERS = [
  { key: 'all', label: 'Mind' },
  { key: 'mine', label: 'Saját' },
  { key: 'starred', label: 'Csillagozott' },
  { key: 'watching', label: 'Figyelt' },
  { key: 'private', label: 'Privát' },
];

const FEED = [
  { id: 'f1', owner: 'nordlicht', name: 'pocketbase-rn', desc: 'PocketBase kliens React Native-hez, offline szinkronnal és típusokkal.', lang: 'TypeScript', stars: 2400, forks: 180, trend: '+120 ma', topics: ['react-native', 'backend', 'offline'], tags: ['felkapott', 'Mobil'] },
  { id: 'f2', owner: 'tessera', name: 'tessera', desc: 'Moduláris jegyzetelő alkalmazás helyi tárolással és titkosítással.', lang: 'Rust', stars: 8700, forks: 410, trend: '+310 ma', topics: ['notes', 'privacy', 'desktop'], tags: ['felkapott', 'Rust'] },
  { id: 'f3', owner: 'kavics', name: 'kavics', desc: 'Minimalista időzítő és fókusz app, reklám és fiók nélkül.', lang: 'Kotlin', stars: 640, forks: 32, trend: 'új', topics: ['android', 'productivity'], tags: ['új', 'Mobil'] },
  { id: 'f4', owner: 'hivatal-hu', name: 'ugyfelkapu-cli', desc: 'Magyar hivatali űrlapok kitöltése parancssorból.', lang: 'Python', stars: 1300, forks: 90, trend: '+45 ma', topics: ['cli', 'automation'], tags: ['felkapott', 'Python'] },
  { id: 'f5', owner: 'orbit', name: 'orbit-charts', desc: 'Gyors, kicsi diagramkönyvtár, függőségek nélkül.', lang: 'JavaScript', stars: 15200, forks: 900, trend: '+80 ma', topics: ['charts', 'dataviz'], tags: ['felkapott', 'JavaScript'] },
  { id: 'f6', owner: 'mira', name: 'mira-player', desc: 'Nyílt forráskódú helyi zenelejátszó, szép felülettel.', lang: 'Kotlin', stars: 5200, forks: 260, trend: 'új', topics: ['music', 'android', 'player'], tags: ['új', 'Mobil'] },
  { id: 'f7', owner: 'fenyo', name: 'fenyo-sync', desc: 'Fájlszinkron több eszköz között, szerver nélkül.', lang: 'Rust', stars: 3100, forks: 140, trend: 'új', topics: ['sync', 'p2p'], tags: ['új', 'Rust'] },
  { id: 'f8', owner: 'daruvasarlo', name: 'scraper-kit', desc: 'Weboldal-adatgyűjtő eszközkészlet kezdőknek.', lang: 'Python', stars: 980, forks: 70, trend: 'új', topics: ['scraping', 'data'], tags: ['új', 'Python'] },
  { id: 'f9', owner: 'szivarvany', name: 'rn-gestures', desc: 'Kézmozdulatok és animációk React Native-hez, példákkal.', lang: 'JavaScript', stars: 1900, forks: 120, trend: '+22 ma', topics: ['react-native', 'animation'], tags: ['JavaScript', 'Mobil'] },
];

const INITIAL_NOTIFS = [
  { id: 'n1', repo: 'octogit-demo/demo-wallet', title: 'Vonalkód-olvasó nem találja a kamerát Androidon', reason: 'comment', meta: 'hozzászólás', time: '12 perce', unread: true },
  { id: 'n2', repo: 'expo/expo', title: 'Fix SecureStore keychain access on iOS 18', reason: 'review', meta: 'review kérés', time: '1 órája', unread: true },
  { id: 'n3', repo: 'octogit-demo/demo-home', title: 'Eszközlista betöltési hiba', reason: 'assign', meta: 'hozzád rendelték', time: '3 órája', unread: true },
  { id: 'n4', repo: 'octogit-demo/demo-client', title: 'Add dark mode tokens to theme', reason: 'review', meta: 'review kérés', time: '5 órája', unread: true },
  { id: 'n5', repo: 'facebook/react-native', title: 'Update Hermes to latest version', reason: 'watch', meta: 'követett', time: 'tegnap', unread: false },
  { id: 'n6', repo: 'octogit-demo/demo-wallet', title: 'Kártyák rendezése húzással', reason: 'mention', meta: 'megemlítés', time: '2 napja', unread: false },
];

const REASON_ICON = {
  comment: 'chatbubble-outline',
  review: 'eye-outline',
  assign: 'person-add-outline',
  watch: 'bookmark-outline',
  mention: 'at-outline',
};

const ICON_COLOR = {
  'pin': '#ff7a7a',
  'pin-outline': '#ff7a7a',
  'lock-closed-outline': '#ffb74d',
  'book-outline': '#4da3ff',
  'chatbubble-outline': '#4da3ff',
  'eye-outline': '#b388ff',
  'person-add-outline': '#4ade80',
  'bookmark-outline': '#ffd54f',
  'at-outline': '#ff8a65',
  'notifications-outline': '#ffd54f',
  'code-slash-outline': '#4da3ff',
  'star-outline': '#ffd54f',
  star: '#ffd54f',
  'git-branch-outline': '#4ade80',
  'search-outline': '#4da3ff',
  'close-circle': '#ff6b6b',
  add: '#4ade80',
  'checkmark-done-outline': '#4da3ff',
  'options-outline': '#b388ff',
  close: '#ff6b6b',
  'business-outline': '#4da3ff',
  'settings-outline': '#ff8a65',
  'megaphone-outline': '#ffb74d',
  'log-out-outline': '#ff6b6b',
  'folder-outline': '#4da3ff',
  'document-text-outline': '#b388ff',
  'open-outline': '#4da3ff',
  'git-network-outline': '#4ade80',
  'pricetag-outline': '#4ade80',
  'download-outline': '#4da3ff',
  'cube-outline': '#ffb74d',
  'document-outline': '#8a8a8a',
  'image-outline': '#4ade80',
  'create-outline': '#ffd54f',
  checkmark: '#4ade80',
  'cloud-upload-outline': '#4da3ff',
  'alert-circle-outline': '#4ade80',
  'git-pull-request-outline': '#4ade80',
  'git-merge-outline': '#b388ff',
  'checkmark-circle-outline': '#b388ff',
  'add-circle-outline': '#4ade80',
  'remove-circle-outline': '#ff6b6b',
  'swap-horizontal-outline': '#b388ff',
  'person-remove-outline': '#8a8a8a',
  'refresh-outline': '#4ade80',
  'close-circle-outline': '#ff6b6b',
  'link-outline': '#4da3ff',
  'flag-outline': '#4da3ff',
  'lock-open-outline': '#8a8a8a',
  'trash-outline': '#ff6b6b',
  'trending-up-outline': '#4ade80',
  'flame-outline': '#ffb74d',
  'albums-outline': '#b388ff',
};
const ic = (name) => ICON_COLOR[name] || C.text;

const SHEEN_N = 24;
const sheenCache = {};
const sheenLayers = (pill, k) => {
  const key = `${pill ? 'p' : 'n'}${k}`;
  if (sheenCache[key]) return sheenCache[key];
  const d = [];
  for (let i = 0; i < SHEEN_N; i++) {
    const t = (i + 0.5) / SHEEN_N;
    let v;
    if (pill) {
      v = t < 0.6 ? 0.15 * Math.pow(1 - t / 0.6, 1.6) : -0.09 * Math.pow((t - 0.6) / 0.4, 1.3);
    } else {
      const w = t < 0.62 ? 0.15 * Math.pow(1 - t / 0.62, 1.8) : 0;
      const b = t > 0.45 ? 0.09 * Math.pow((t - 0.45) / 0.55, 1.6) : 0;
      v = w - b;
    }
    d.push(v * k);
  }
  const white = (i) => (i < SHEEN_N ? Math.max(d[i], 0) : 0);
  const black = (i) => (i >= 0 ? Math.max(-d[i], 0) : 0);
  const out = [];
  for (let i = 0; i < SHEEN_N; i++) {
    const wi = white(i) - white(i + 1);
    if (wi > 0.0004) out.push({ style: { top: 0, height: `${(((i + 1) / SHEEN_N) * 100).toFixed(3)}%` }, color: `rgba(255,255,255,${+wi.toFixed(4)})` });
    const bi = black(i) - black(i - 1);
    if (bi > 0.0004) out.push({ style: { top: `${((i / SHEEN_N) * 100).toFixed(3)}%`, bottom: 0 }, color: `rgba(0,0,0,${+bi.toFixed(4)})` });
  }
  sheenCache[key] = out;
  return out;
};

const SHINE_W = [78, 62, 46, 30, 16];
const shineRows = (k) => {
  const rows = [
    { y: 1, peak: 0.3 },
    { y: 2, peak: 0.13 },
    { y: 3, peak: 0.05 },
  ];
  const out = [];
  rows.forEach((r) => {
    SHINE_W.forEach((w, j) => {
      const inc = (r.peak * k) / SHINE_W.length;
      out.push({ key: `${r.y}-${j}`, top: r.y, left: `${((100 - w) / 2).toFixed(2)}%`, width: `${w}%`, color: `rgba(255,255,255,${+inc.toFixed(4)})` });
    });
  });
  return out;
};

function GlassSheenImpl({ r = 14, k = 1, size, inset, shine }) {
  const depth = React.useContext(DepthContext);
  if (!depth.on) return null;
  const ins = inset || {};
  const a = (v) => `rgba(255,255,255,${+(v * k).toFixed(3)})`;
  const layers = sheenLayers(!!size, k);
  const showShine = !size || !!shine;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: -(ins.t || 0),
        left: -(ins.l || 0),
        right: -(ins.r || 0),
        bottom: -(ins.b || 0),
        borderRadius: r,
        overflow: 'hidden',
      }}
    >
      {layers.map((l, i) => (
        <View key={i} style={[{ position: 'absolute', left: 0, right: 0, backgroundColor: l.color }, l.style]} />
      ))}
      {showShine &&
        shineRows(k).map((b) => (
          <View key={b.key} style={{ position: 'absolute', top: b.top, left: b.left, width: b.width, height: 1, backgroundColor: b.color }} />
        ))}
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: r,
            borderWidth: 1,
            borderTopColor: a(0.2),
            borderLeftColor: a(0.1),
            borderRightColor: a(0.1),
            borderBottomColor: a(0.06),
          },
        ]}
      />
    </View>
  );
}

const sameSheen = (a, b) =>
  a.r === b.r &&
  a.k === b.k &&
  !!a.shine === !!b.shine &&
  (a.size ? a.size.h : 0) === (b.size ? b.size.h : 0) &&
  (a.inset ? a.inset.t : 0) === (b.inset ? b.inset.t : 0) &&
  (a.inset ? a.inset.r : 0) === (b.inset ? b.inset.r : 0) &&
  (a.inset ? a.inset.b : 0) === (b.inset ? b.inset.b : 0) &&
  (a.inset ? a.inset.l : 0) === (b.inset ? b.inset.l : 0);
const GlassSheen = React.memo(GlassSheenImpl, sameSheen);

const borderInset = (st) => {
  const w = (v) => (typeof v === 'number' ? v : typeof st.borderWidth === 'number' ? st.borderWidth : 0);
  return { t: w(st.borderTopWidth), r: w(st.borderRightWidth), b: w(st.borderBottomWidth), l: w(st.borderLeftWidth) };
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const PRESS_SCALE = 0.95;
const PRESS_DELAY = 110;
function Btn({ style, onPress, onPressIn, onPressOut, activeOpacity, children, ...rest }) {
  const scale = useRef(new Animated.Value(1)).current;
  const timer = useRef(null);
  const shown = useRef(false);
  const wasShown = useRef(false);
  const to = (v) =>
    moveTo(scale, { toValue: v, useNativeDriver: true, speed: 60, bounciness: 0 }).start();
  useEffect(() => () => clearTimeout(timer.current), []);
  const depthOn = React.useContext(DepthContext).on;
  const flat = StyleSheet.flatten(style) || {};
  const glass = depthOn && (flat.backgroundColor === C.btn || flat.backgroundColor === C.btnHi);
  return (
    <AnimatedPressable
      {...rest}
      style={[style, !depthOn && FLAT_SHADOW, { transform: [{ scale }] }]}
      onPressIn={(e) => {
        clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          shown.current = true;
          to(PRESS_SCALE);
        }, PRESS_DELAY);
        onPressIn && onPressIn(e);
      }}
      onPressOut={(e) => {
        clearTimeout(timer.current);
        wasShown.current = shown.current;
        if (shown.current) to(1);
        shown.current = false;
        onPressOut && onPressOut(e);
      }}
      onPress={
        onPress
          ? (e) => {
              if (!wasShown.current) {
                Animated.sequence([
                  Animated.timing(scale, { toValue: PRESS_SCALE, duration: 80, useNativeDriver: true }),
                  Animated.delay(60),
                  Animated.timing(scale, { toValue: 1, duration: 140, useNativeDriver: true }),
                ]).start();
              }
              wasShown.current = false;
              onPress(e);
            }
          : undefined
      }
    >
      {children}
      {glass && <GlassSheen r={typeof flat.borderRadius === 'number' ? flat.borderRadius : 0} inset={borderInset(flat)} />}
    </AnimatedPressable>
  );
}

const SW_W = 58;
const SW_H = 34;
const SW_PAD = 4;
const SW_D = SW_H - 2 * SW_PAD;
const SW_TRAVEL = SW_W - 2 * SW_PAD - SW_D;
const SW_THUMB_R = SQ - SW_PAD;
function FluidSwitch({ value, onValueChange, disabled }) {
  const depthOn = React.useContext(DepthContext).on;
  const fluidOn = React.useContext(FluidContext).on;
  const pos = useRef(new Animated.Value(value ? 1 : 0)).current;
  const press = useRef(new Animated.Value(0)).current;
  const cur = useRef(value ? 1 : 0);
  const target = useRef(value ? 1 : 0);
  const drag = useRef({ base: 0, moved: false, t0: 0 });
  const h = useRef({});
  h.current = { value, onValueChange, disabled };

  useEffect(() => {
    const id = pos.addListener(({ value: v }) => {
      cur.current = v;
    });
    return () => pos.removeListener(id);
  }, [pos]);

  const springTo = (to, vx) => {
    target.current = to;
    moveTo(pos, {
      toValue: to,
      velocity: vx || 0,
      stiffness: 260,
      damping: 15,
      mass: 0.9,
      useNativeDriver: true,
    }).start();
  };
  const grow = (to) => !FLUID_ON ? undefined : moveTo(press, { toValue: to, stiffness: 420, damping: 22, mass: 0.7, useNativeDriver: true }).start();

  useEffect(() => {
    const to = value ? 1 : 0;
    if (target.current !== to) springTo(to);
  }, [value]);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !h.current.disabled,
      onMoveShouldSetPanResponder: () => !h.current.disabled,
      onPanResponderTerminationRequest: () => !drag.current.moved,
      onPanResponderGrant: () => {
        pos.stopAnimation();
        drag.current = { base: cur.current, moved: false, t0: Date.now() };
        grow(1);
      },
      onPanResponderMove: (_, g) => {
        if (!drag.current.moved && Math.abs(g.dx) < 4) return;
        drag.current.moved = true;
        let p = drag.current.base + g.dx / SW_TRAVEL;
        if (p < 0) p *= 0.25;
        else if (p > 1) p = 1 + (p - 1) * 0.25;
        pos.setValue(p);
      },
      onPanResponderRelease: (_, g) => {
        grow(0);
        const c = h.current;
        if (!drag.current.moved) {
          const to = c.value ? 0 : 1;
          springTo(to);
          c.onValueChange && c.onValueChange(!c.value);
          return;
        }
        const projected = cur.current + (g.vx * 90) / SW_TRAVEL;
        const to = projected > 0.5 ? 1 : 0;
        springTo(to, (g.vx * 1000) / SW_TRAVEL);
        if ((to === 1) !== !!c.value) c.onValueChange && c.onValueChange(to === 1);
      },
      onPanResponderTerminate: () => {
        grow(0);
        springTo(h.current.value ? 1 : 0);
      },
    })
  ).current;

  const clamped = pos.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' });
  const bump = pos.interpolate({ inputRange: [-0.2, 0, 0.5, 1, 1.2], outputRange: [0, 0, 1, 0, 0], extrapolate: 'clamp' });
  const scaleX = fluidOn
    ? Animated.add(
        press.interpolate({ inputRange: [0, 1], outputRange: [1, 1.17] }),
        bump.interpolate({ inputRange: [0, 1], outputRange: [0, 0.38] })
      )
    : 1;
  const scaleY = fluidOn ? bump.interpolate({ inputRange: [0, 1], outputRange: [1, 0.88] }) : 1;
  return (
    <View
      hitSlop={8}
      style={{ width: SW_W, height: SW_H, opacity: disabled ? 0.4 : 1 }}
      {...pan.panHandlers}
    >
      <View style={[styles.swTrack, { backgroundColor: C.gray, borderColor: C.grayHi }]} />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.swTrack,
          { backgroundColor: NAV_GREEN, borderColor: NAV_GREEN, opacity: clamped },
          depthOn && Platform.OS === 'ios' && { shadowColor: NAV_GREEN, shadowOpacity: 0.55, shadowRadius: 9, shadowOffset: { width: 0, height: 0 } },
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.swThumb,
          depthOn && GLASS,
          {
            transform: [
              { translateX: pos.interpolate({ inputRange: [0, 1], outputRange: [0, SW_TRAVEL], extrapolate: 'clamp' }) },
              { scaleX },
              { scaleY },
            ],
          },
        ]}
      >
        <GlassSheen r={SW_THUMB_R} k={0.6} />
        <Animated.View style={{ opacity: clamped, transform: [{ scale: clamped.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }}>
          <Ionicons name="checkmark" size={16} color={NAV_GREEN} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const fmt = (n) =>
  n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : String(n);

const PULL_GREEN = '#4ade80';
const PULL_TRIGGER = 46;
const PULL_TRIGGER_IOS = 70;
const PULL_MIN_SHOW = 700;
const PULL_EXIT_DELAY = 120;
const PULL_TOP_SLACK = 12;
const PULL_CHIP_FROM = 700;
const PULL_D = 36;
const PULL_RING_R = 9;
const PULL_RING_C = 2 * Math.PI * PULL_RING_R;
const pullResist = (d) => 120 * (1 - Math.exp(-d / 170));

function GlassBlur({ r, target, intensity = 100 }) {
  if (!BlurView) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: r, overflow: 'hidden' }]}>
      <BlurView
        intensity={intensity}
        tint="dark"
        blurTarget={target}
        blurMethod="dimezisBlurView"
        experimentalBlurMethod="dimezisBlurView"
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}
const AnimatedRing = Animated.createAnimatedComponent(Circle);
const PULL_REST = 10;
function PullIndicator({ pull, out, spin, top = 0 }) {
  const rot = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!spin) return undefined;
    rot.setValue(0);
    const loop = Animated.loop(Animated.timing(rot, { toValue: 1, duration: 760, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [spin]); // eslint-disable-line react-hooks/exhaustive-deps
  const arc = pull.interpolate({ inputRange: [0, 1], outputRange: [PULL_RING_C * 0.92, PULL_RING_C * 0.34], extrapolate: 'clamp' });
  const stroke = pull.interpolate({ inputRange: [0.55, 1], outputRange: ['rgba(255,255,255,0.45)', PULL_GREEN], extrapolate: 'clamp' });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.pullWrap,
        { top },
        {
          opacity: out.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
          transform: [{ scale: out.interpolate({ inputRange: [0, 1], outputRange: [1, 0.85] }) }],
        },
      ]}
    >
      <Animated.View
        style={[
          styles.pullDisc,
          {
            opacity: pull.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
            transform: [
              { translateY: pull.interpolate({ inputRange: [0, 1, 1.3], outputRange: [-PULL_D, PULL_REST, PULL_REST + 6], extrapolate: 'clamp' }) },
              { scale: pull.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1], extrapolate: 'clamp' }) },
              { rotate: pull.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '200deg'], extrapolate: 'clamp' }) },
            ],
          },
        ]}
      >
        <Animated.View style={{ transform: [{ rotate: rot.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
          <Svg width={PULL_D} height={PULL_D} viewBox={`0 0 ${PULL_D} ${PULL_D}`}>
            <Circle cx={PULL_D / 2} cy={PULL_D / 2} r={PULL_RING_R} stroke="rgba(255,255,255,0.1)" strokeWidth={2} fill="none" />
            <AnimatedRing
              cx={PULL_D / 2}
              cy={PULL_D / 2}
              r={PULL_RING_R}
              stroke={stroke}
              strokeWidth={2}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${PULL_RING_C} ${PULL_RING_C}`}
              strokeDashoffset={arc}
              transform={`rotate(-90 ${PULL_D / 2} ${PULL_D / 2})`}
            />
          </Svg>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

// Indításkori „token keresése” képernyő: pulzáló polip + forgó gyűrű + felirat, hogy látszódjon, mi történik
function BootLoader({ label }) {
  const rot = useRef(new Animated.Value(0)).current;
  const beat = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const spin = Animated.loop(Animated.timing(rot, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: true }));
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(beat, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(beat, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    spin.start();
    pulse.start();
    return () => {
      spin.stop();
      pulse.stop();
    };
  }, [rot, beat]);
  const D = 96;
  const R = 44;
  const C2 = 2 * Math.PI * R;
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ width: D, height: D, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View
          style={{ position: 'absolute', transform: [{ rotate: rot.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}
        >
          <Svg width={D} height={D} viewBox={`0 0 ${D} ${D}`}>
            <Circle cx={D / 2} cy={D / 2} r={R} stroke="rgba(255,255,255,0.1)" strokeWidth={3} fill="none" />
            <Circle
              cx={D / 2}
              cy={D / 2}
              r={R}
              stroke={PULL_GREEN}
              strokeWidth={3}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${C2 * 0.3} ${C2}`}
              transform={`rotate(-90 ${D / 2} ${D / 2})`}
            />
          </Svg>
        </Animated.View>
        <Animated.View style={{ transform: [{ scale: beat.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.06] }) }] }}>
          <Image source={OCTO_SPRITE} style={{ width: 52, height: Math.round(52 * OCTO_SPRITE_RATIO) }} resizeMode="contain" />
        </Animated.View>
      </View>
      <Text style={{ color: C.soft, fontSize: 14, marginTop: 18 }}>{label}</Text>
    </View>
  );
}

const PullScroll = React.forwardRef(function PullScroll({ refreshing, onRefresh, onScroll, children, style, pullDisabled, chipInset = 14, topInset = 0, ...rest }, ref) {
  const ios = Platform.OS === 'ios';
  const pull = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(0)).current;
  const [local, setLocal] = useState(false);
  const [hold, setHold] = useState(false);
  const busy = refreshing !== undefined ? !!refreshing : local;
  const spin = busy || hold;
  const spinRef = useRef(false);
  spinRef.current = spin;
  const hRef = useRef({});
  hRef.current = { onRefresh, refreshing, disabled: !!pullDisabled };
  const scrollY = useRef(0);
  const lastY = useRef(0);
  const inner = useRef(null);
  const chipA = useRef(new Animated.Value(0)).current;
  const chipRef = useRef(false);
  const chipTimer = useRef(null);
  const [chipOn, setChipOn] = useState(false);
  const dragVal = useRef(0);
  const lockAt = useRef(0);
  const holdTimer = useRef(null);
  const alive = useRef(true);
  const wasSpin = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearTimeout(holdTimer.current);
      clearTimeout(chipTimer.current);
    };
  }, []);

  const trigger = () => {
    const h = hRef.current;
    if (!h.onRefresh || h.disabled || spinRef.current) return;
    setHold(true);
    clearTimeout(holdTimer.current);
    holdTimer.current = setTimeout(() => alive.current && setHold(false), PULL_MIN_SHOW);
    let r;
    try {
      r = h.onRefresh();
    } catch (e) {
      r = null;
    }
    if (h.refreshing === undefined) {
      setLocal(true);
      Promise.resolve(r)
        .catch(() => {})
        .then(() => alive.current && setLocal(false));
    }
  };
  const triggerRef = useRef(trigger);
  triggerRef.current = trigger;

  useEffect(() => {
    if (spin) {
      wasSpin.current = true;
      out.stopAnimation();
      out.setValue(0);
      Animated.timing(pull, { toValue: 1, duration: 160, useNativeDriver: false }).start();
    }
    if (wasSpin.current) {
      wasSpin.current = false;
      lockAt.current = Date.now();
      dragVal.current = 0;
      Animated.timing(out, { toValue: 1, duration: 220, delay: PULL_EXIT_DELAY, useNativeDriver: false }).start(({ finished }) => {
        if (finished) {
          pull.setValue(0);
          out.setValue(0);
        }
      });
    }
    return undefined;
  }, [spin]); // eslint-disable-line react-hooks/exhaustive-deps

  const showChip = (v) => {
    if (chipRef.current === v) return;
    chipRef.current = v;
    setChipOn(v);
    Animated.timing(chipA, { toValue: v ? 1 : 0, duration: 160, useNativeDriver: false }).start();
  };
  const refreshNow = () => {
    showChip(false);
    if (inner.current && inner.current.scrollTo) inner.current.scrollTo({ y: 0, animated: true });
    setTimeout(() => alive.current && triggerRef.current(), 380);
  };
  const setRefs = useCallback(
    (node) => {
      inner.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    },
    [ref]
  );

  const handleScroll = (e) => {
    const y = e.nativeEvent.contentOffset.y;
    scrollY.current = y;
    const dy = y - lastY.current;
    lastY.current = y;
    if (y > PULL_CHIP_FROM && dy < -4 && !spinRef.current) {
      showChip(true);
      clearTimeout(chipTimer.current);
      chipTimer.current = setTimeout(() => alive.current && showChip(false), 4000);
    } else if (y <= PULL_CHIP_FROM || dy > 6) {
      showChip(false);
    }
    if (ios && !spinRef.current) {
      if (lockAt.current) {
        if (y >= -1 || Date.now() - lockAt.current > 900) lockAt.current = 0;
      } else {
        pull.setValue(Math.max(0, Math.min(1.3, -y / PULL_TRIGGER_IOS)));
      }
    }
    if (onScroll) onScroll(e);
  };

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) =>
        !ios && !!hRef.current.onRefresh && !hRef.current.disabled && !spinRef.current && scrollY.current <= PULL_TOP_SLACK && g.dy > 8 && g.dy > Math.abs(g.dx) * 1.6,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (_, g) => {
        pan.base = g.dy;
        lockAt.current = 0;
      },
      onPanResponderMove: (_, g) => {
        const d = pullResist(Math.max(0, g.dy - (pan.base || 0)));
        dragVal.current = d;
        pull.setValue(Math.min(1.3, d / PULL_TRIGGER));
      },
      onPanResponderRelease: () => finish(),
      onPanResponderTerminate: () => finish(),
    })
  ).current;
  const finish = () => {
    if (dragVal.current >= PULL_TRIGGER && !spinRef.current) {
      triggerRef.current();
    } else if (!spinRef.current) {
      Animated.timing(pull, { toValue: 0, duration: 220, useNativeDriver: false }).start();
      dragVal.current = 0;
    }
  };

  const ccs = [rest.contentContainerStyle, topInset ? { paddingTop: topInset } : null];
  const sInsets = topInset ? { top: topInset } : undefined;
  if (!onRefresh) {
    return (
      <ScrollView ref={ref} {...rest} contentContainerStyle={ccs} scrollIndicatorInsets={sInsets} onScroll={onScroll}>
        {children}
      </ScrollView>
    );
  }
  const sv = (
    <ScrollView
      ref={setRefs}
      style={styles.flex}
      {...rest}
      contentContainerStyle={ccs}
      scrollIndicatorInsets={sInsets}
      onScroll={handleScroll}
      scrollEventThrottle={rest.scrollEventThrottle || 16}
      refreshControl={
        ios ? <RefreshControl refreshing={spin} onRefresh={() => triggerRef.current()} tintColor="transparent" colors={['transparent']} progressBackgroundColor="transparent" /> : undefined
      }
    >
      {children}
    </ScrollView>
  );
  return (
    <View style={[styles.flex, style, { overflow: 'hidden' }]} {...(ios ? {} : pan.panHandlers)}>
      {sv}
      <PullIndicator pull={pull} out={out} spin={spin} top={topInset} />
      <Animated.View
        pointerEvents={chipOn ? 'auto' : 'none'}
        style={[
          styles.pullChipWrap,
          { paddingRight: chipInset, marginTop: topInset },
          { opacity: chipA, transform: [{ translateY: chipA.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] }) }] },
        ]}
      >
        <Pressable onPress={refreshNow} style={({ pressed }) => [styles.pullChip, pressed && { opacity: 0.7 }]}>
          <Ionicons name="arrow-up" size={13} color={C.soft} />
          <Text style={styles.pullChipText}>{T2('Frissítés', 'Refresh')}</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
});

const repoSheet = (r) => ({
  icon: r.isPrivate ? 'lock-closed-outline' : 'book-outline',
  overline: r.owner,
  title: r.name,
  body: tr(r.desc),
  meta: `${r.lang}  ·  ${fmt(r.stars)} ${tr('csillag')}  ·  ${tr('frissítve')} ${tr(r.updated)}`,
  url: r.url || `https://github.com/${r.owner}/${r.name}`,
  repo: { owner: r.owner, name: r.name, desc: r.desc, lang: r.lang, stars: r.stars, forks: r.forks, isPrivate: r.isPrivate, url: r.url },
});

const notifSheet = (n) => ({
  icon: REASON_ICON[n.reason] || 'notifications-outline',
  overline: n.repo,
  title: tr(n.title),
  tTitle: true,
  body: '',
  meta: `${tr(n.meta)}  ·  ${tr(n.time)}`,
  url: n.url || `https://github.com/${n.repo}`,
});

function SectionHeader({ title, action, onAction, extraLabel, extraIcon, onExtra }) {
  return (
    <View style={styles.sectionHead}>
      <Text style={styles.sectionTitle}>{tr(title)}</Text>
      <View style={styles.rowCenter}>
        {!!onExtra && (
          <Btn style={[styles.linkBtn, { paddingLeft: 10, marginRight: 8 }]} onPress={onExtra} activeOpacity={0.8}>
            <Ionicons name={extraIcon || 'pin-outline'} size={14} color={ic(extraIcon || 'pin-outline')} />
            {!!extraLabel && <Text style={styles.linkBtnText}>{extraLabel}</Text>}
          </Btn>
        )}
        {!!onAction && (
          <Btn style={styles.linkBtn} onPress={onAction} activeOpacity={0.8}>
            <Text style={styles.linkBtnText}>{tr(action)}</Text>
            <Ionicons name="chevron-forward" size={14} color={C.text} />
          </Btn>
        )}
      </View>
    </View>
  );
}

const HEADER_SLIDE = 16;
const UPD_BIG_M = 12;
const UPD_BIG_TOP = 6;
const UPD_BIG_H = 78;

const Header = React.memo(function Header({
  position,
  scrollXJS,
  width,
  onProfile,
  onMarkAll,
  onAdd,
  user,
  updateAvail,
  boardNew,
  updateBanner,
  updateExpanded,
  onUpdatePress,
  onUpdateDismiss,
  onUpdateCollapse,
  onMeasure,
  notice,
  blurTarget,
  onCapsuleTouch,
}) {
  useLang();
  const range = (i) => [i - 1, i, i + 1];

  const [page, setPage] = useState(0);
  useEffect(() => {
    let cur = 0;
    const id = scrollXJS.addListener(({ value }) => {
      const next = clamp(Math.round(value / width), 0, TABS.length - 1);
      if (next !== cur) {
        cur = next;
        setPage(next);
      }
    });
    return () => scrollXJS.removeListener(id);
  }, [scrollXJS, width]);

  const rights = useMemo(
    () => [
      null,
      <RoundBtn icon="add" onPress={onAdd} />,
      <RoundBtn icon="checkmark-done-outline" onPress={onMarkAll} />,
      null,
    ],
    [onMarkAll, onAdd]
  );

  const wantPill = !!updateBanner && page === 0;
  const [mounted, setMounted] = useState(wantPill);
  const pillVis = useRef(new Animated.Value(wantPill ? 1 : 0)).current;
  useEffect(() => {
    if (!updateBanner) {
      setMounted(false);
      pillVis.setValue(0);
      return undefined;
    }
    if (wantPill) {
      try {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      } catch (e) {}
      setMounted(true);
      Animated.timing(pillVis, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    } else {
      Animated.timing(pillVis, { toValue: 0, duration: 110, easing: Easing.out(Easing.quad), useNativeDriver: false }).start(({ finished }) => {
        if (!finished) return;
        try {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        } catch (e) {}
        setMounted(false);
      });
    }
    return undefined;
  }, [wantPill, updateBanner, pillVis]);
  const showPill = mounted && !!updateBanner;
  const rightVis = useRef(new Animated.Value(showPill ? 0 : 1)).current;
  useEffect(() => {
    if (showPill) {
      rightVis.stopAnimation();
      rightVis.setValue(0);
    } else {
      Animated.timing(rightVis, { toValue: 1, duration: 200, delay: 90, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    }
  }, [showPill, rightVis]);

  const updP = useRef(new Animated.Value(updateExpanded ? 0 : 1)).current;
  const updIn = useRef(new Animated.Value(updateExpanded ? 0 : 1)).current;
  const [pillLayout, setPillLayout] = useState(null);
  const pillReady = showPill && !!pillLayout;
  useEffect(() => {
    if (!pillReady || !updateExpanded) return;
    moveTo(updIn, { toValue: 1, stiffness: 150, damping: 17, mass: 1, useNativeDriver: false }).start();
  }, [pillReady, updateExpanded, updIn]);
  useEffect(() => {
    moveTo(updP, {
      toValue: updateExpanded ? 0 : 1,
      stiffness: 190,
      damping: 21,
      mass: 1,
      useNativeDriver: false,
    }).start();
    if (!updateExpanded) {
      moveTo(updIn, { toValue: 1, stiffness: 200, damping: 24, mass: 1, useNativeDriver: false }).start();
    }
  }, [updateExpanded, updP, updIn]);
  const onPillLayout = useCallback((e) => {
    const l = e.nativeEvent.layout;
    setPillLayout((cur) =>
      cur && cur.x === l.x && cur.y === l.y && cur.width === l.width && cur.height === l.height ? cur : l
    );
  }, []);
  const updOut = useRef(new Animated.Value(0)).current;
  const exitingRef = useRef(false);
  const [exiting, setExiting] = useState(false);
  useEffect(() => {
    if (!updateBanner) {
      updOut.setValue(0);
      exitingRef.current = false;
      setExiting(false);
    }
  }, [updateBanner, updOut]);
  const handleDismiss = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    setExiting(true);
    Animated.timing(updOut, { toValue: 1, duration: 320, easing: Easing.bezier(0.4, 0, 0.2, 1), useNativeDriver: false }).start(() => {
      try {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      } catch (e) {}
      onUpdateDismiss && onUpdateDismiss();
    });
  }, [updOut, onUpdateDismiss]);
  const onWrapLayout = useCallback((e) => onMeasure && onMeasure(e.nativeEvent.layout.height), [onMeasure]);

  const dragY = useRef(new Animated.Value(0)).current;
  const swipeRef = useRef({ expanded: updateExpanded, collapse: onUpdateCollapse });
  swipeRef.current = { expanded: updateExpanded, collapse: onUpdateCollapse };
  const swipePan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponderCapture: (_e, g) =>
        swipeRef.current.expanded && g.dy < -6 && Math.abs(g.dy) > Math.abs(g.dx) * 1.2,
      onPanResponderGrant: () => dragY.stopAnimation(),
      onPanResponderMove: (_e, g) => dragY.setValue(Math.min(0, g.dy)),
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_e, g) => {
        const done = swipeRef.current.expanded && (g.dy < -18 || g.vy < -0.4);
        if (done && swipeRef.current.collapse) swipeRef.current.collapse();
        moveTo(dragY, { toValue: 0, stiffness: 220, damping: 22, mass: 1, useNativeDriver: false }).start();
      },
      onPanResponderTerminate: () => {
        moveTo(dragY, { toValue: 0, stiffness: 220, damping: 22, mass: 1, useNativeDriver: false }).start();
      },
    })
  ).current;

  const pillInner = showPill ? (
    <>
      <Btn style={styles.updatePillMain} onPress={onUpdatePress} activeOpacity={0.8}>
        <Ionicons name="cloud-download-outline" size={18} color="#000" />
        <View style={{ flexShrink: 1 }}>
          <Text style={styles.updatePillTitle} numberOfLines={1}>
            {T2('Új frissítés', 'New update')}
          </Text>
          {!!updLabel(updateBanner) && (
            <Text style={styles.updatePillSub} numberOfLines={1}>
              {updLabel(updateBanner)}
            </Text>
          )}
        </View>
      </Btn>
      <Btn
        style={styles.updatePillClose}
        onPress={handleDismiss}
        activeOpacity={0.7}
        hitSlop={{ top: 8, bottom: 8, left: 4, right: 8 }}
      >
        <Ionicons name="close" size={18} color="#222" />
      </Btn>
    </>
  ) : null;
  const bigW = width - UPD_BIG_M * 2;


  return (
    <View style={styles.headerWrap} onLayout={onWrapLayout}>
    <HeaderGlass target={blurTarget} />
    <View style={styles.header}>
      <Btn style={styles.avatar} onPress={onProfile} activeOpacity={0.8}>
        {user && user.avatar ? (
          <Image source={{ uri: user.avatar }} style={styles.avatarImg} />
        ) : (
          <Text style={styles.avatarText}>{((user && user.name) || '?')[0].toUpperCase()}</Text>
        )}
        {(!!updateAvail || !!boardNew) && <View pointerEvents="none" style={styles.avatarDot} />}
      </Btn>

      <View style={[styles.headerTitleBox, showPill && { minWidth: 92 }]}>
        {TABS.map((t, i) => (
          <Animated.Text
            key={t.key}
            pointerEvents="none"
            numberOfLines={1}
            style={[
              styles.headerTitle,
              styles.headerLayer,
              {
                opacity: position.interpolate({
                  inputRange: range(i),
                  outputRange: [0, 1, 0],
                  extrapolate: 'clamp',
                }),
                transform: [
                  {
                    translateX: position.interpolate({
                      inputRange: range(i),
                      outputRange: [HEADER_SLIDE, 0, -HEADER_SLIDE],
                      extrapolate: 'clamp',
                    }),
                  },
                ],
              },
            ]}
          >
            {tr(t.label)}
          </Animated.Text>
        ))}
      </View>

      {showPill && (
        <View pointerEvents="none" style={[styles.updatePill, { opacity: 0 }]} onLayout={onPillLayout}>
          {pillInner}
        </View>
      )}

      <View style={[styles.headerRightSlot, showPill && { width: 0 }]}>
        {rights.map((node, i) =>
          node ? (
            <Animated.View
              key={TABS[i].key}
              pointerEvents={page === i ? 'auto' : 'none'}
              style={[
                styles.headerLayer,
                {
                  opacity: Animated.multiply(
                    position.interpolate({
                      inputRange: range(i),
                      outputRange: [0, 1, 0],
                      extrapolate: 'clamp',
                    }),
                    rightVis
                  ),
                  transform: [
                    {
                      scale: position.interpolate({
                        inputRange: range(i),
                        outputRange: [0.5, 1, 0.5],
                        extrapolate: 'clamp',
                      }),
                    },
                  ],
                },
              ]}
            >
              {node}
            </Animated.View>
          ) : null
        )}
      </View>

      {showPill && !!pillLayout && (
        <Animated.View
          pointerEvents={exiting || !wantPill ? 'none' : 'auto'}
          onTouchStart={onCapsuleTouch}
          {...swipePan.panHandlers}
          style={[
            styles.updateOverlay,
            {
              left: updP.interpolate({ inputRange: [0, 1], outputRange: [UPD_BIG_M, pillLayout.x] }),
              top: Animated.add(
                dragY,
                Animated.add(
                Animated.add(
                  updP.interpolate({ inputRange: [0, 1], outputRange: [UPD_BIG_TOP, pillLayout.y] }),
                  updIn.interpolate({ inputRange: [0, 1], outputRange: [-(UPD_BIG_H + 36), 0] })
                ),
                Animated.multiply(updOut, updP.interpolate({ inputRange: [0, 1], outputRange: [-(UPD_BIG_H + 36), -14] }))
                )
              ),
              opacity: Animated.multiply(
                Animated.multiply(
                  updIn.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }),
                  updOut.interpolate({ inputRange: [0, 0.85], outputRange: [1, 0], extrapolate: 'clamp' })
                ),
                pillVis
              ),
              transform: [
                {
                  scale: Animated.multiply(
                    updIn.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1], extrapolate: 'clamp' }),
                    Animated.multiply(
                      updOut.interpolate({ inputRange: [0, 1], outputRange: [1, 0.82] }),
                      pillVis.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] })
                    )
                  ),
                },
              ],
              width: updP.interpolate({ inputRange: [0, 1], outputRange: [bigW, pillLayout.width] }),
              height: updP.interpolate({ inputRange: [0, 1], outputRange: [UPD_BIG_H, pillLayout.height] }),
              borderRadius: updP.interpolate({ inputRange: [0, 1], outputRange: [SQ + 8, SQ] }),
            },
          ]}
        >
          <Animated.View
            pointerEvents={updateExpanded ? 'auto' : 'none'}
            style={[
              styles.updateBig,
              {
                width: bigW,
                opacity: Animated.multiply(
                  updP.interpolate({ inputRange: [0, 0.3], outputRange: [1, 0], extrapolate: 'clamp' }),
                  updIn.interpolate({ inputRange: [0.35, 0.9], outputRange: [0, 1], extrapolate: 'clamp' })
                ),
                transform: [
                  { translateY: updP.interpolate({ inputRange: [0, 0.3], outputRange: [0, -6], extrapolate: 'clamp' }) },
                ],
              },
            ]}
          >
            <Btn style={styles.updateBigMain} onPress={onUpdatePress} activeOpacity={0.85}>
              <View style={styles.updateBigIcon}>
                <Ionicons name="cloud-download-outline" size={24} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.updateBigTitle} numberOfLines={1}>
                  {T2('Új frissítés érhető el', 'A new update is available')}
                </Text>
                <Text style={styles.updateBigSub} numberOfLines={1}>
                  {(updLabel(updateBanner) ? `${updLabel(updateBanner)} · ` : '') +
                    (updateBanner.kind === 'ota' ? T2('Koppints a részletekhez', 'Tap for details') : T2('Koppints a legújabb kiadáshoz', 'Tap for the latest release'))}
                </Text>
              </View>
            </Btn>
            <Btn
              style={styles.updateBigClose}
              onPress={handleDismiss}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 4, right: 8 }}
            >
              <Ionicons name="close" size={22} color="#222" />
            </Btn>
          </Animated.View>
          <Animated.View
            pointerEvents={updateExpanded ? 'none' : 'auto'}
            style={[
              styles.updatePillRow,
              {
                width: pillLayout.width,
                height: pillLayout.height,
                opacity: updP.interpolate({ inputRange: [0.6, 0.95], outputRange: [0, 1], extrapolate: 'clamp' }),
              },
            ]}
          >
            {pillInner}
          </Animated.View>
        </Animated.View>
      )}
    </View>
    {!!notice && <Text style={styles.errorBanner}>{tr(notice)}</Text>}
    </View>
  );
});

function HeaderBlurSource({ targetRef, children }) {
  return BlurTarget ? (
    <BlurTarget ref={targetRef} style={styles.flex}>
      {children}
    </BlurTarget>
  ) : (
    <View style={styles.flex}>{children}</View>
  );
}

function HeaderGlass({ target }) {
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.headerGlass, { backgroundColor: BlurView ? 'rgba(18,18,18,0.18)' : 'rgba(0,0,0,0.82)' }]}
    >
      <GlassBlur r={0} target={target} intensity={100} />
    </View>
  );
}

function RoundBtn({ icon, onPress }) {
  return (
    <Btn style={styles.roundBtn} onPress={onPress} activeOpacity={0.8}>
      <Ionicons name={icon} size={20} color={ic(icon)} />
    </Btn>
  );
}

function SearchBar({ value, onChange, placeholder, style }) {
  return (
    <View style={[styles.search, style]}>
      <Ionicons name="search-outline" size={18} color={ic('search-outline')} />
      <TextInput
        style={styles.searchInput}
        value={value}
        onChangeText={onChange}
        placeholder={tr(placeholder)}
        placeholderTextColor={C.dim}
        autoCapitalize="none"
        autoCorrect={false}
      />
      {value.length > 0 && (
        <Btn onPress={() => onChange('')}>
          <Ionicons name="close-circle" size={18} color={ic('close-circle')} />
        </Btn>
      )}
    </View>
  );
}

const SEG_PAD = 4;
const SEG_H = 36;
const SEG_GROW = 3;
const SegmentedPill = React.memo(function SegmentedPill({ options, onChange, onDrag, ctl, getInit }) {
  const depthOn = React.useContext(DepthContext).on;
  const [w, setW] = useState(0);
  const n = options.length;
  const segW = Math.max(0, w - 2 * SEG_PAD) / n;
  const grow = useRef(new Animated.Value(0)).current;
  const animGrow = (to) => Animated.timing(grow, { toValue: to, duration: 140, useNativeDriver: false }).start();
  const pillL = useRef(new Animated.Value(SEG_PAD)).current;
  const pillW = useRef(new Animated.Value(0)).current;
  const squash = useRef(new Animated.Value(0)).current;
  const init = useRef(getInit ? getInit() : 0).current;
  const tp = useRef(new Animated.Value(init)).current;
  const cur = useRef(init);
  const geo = useRef({ left: [], full: [] });
  geo.current = {
    left: options.map((_, i) => SEG_PAD + i * segW),
    full: options.map(() => segW),
  };
  const engine = useRef(null);
  if (!engine.current) engine.current = makePillEngine(pillL, pillW, squash, init, () => geo.current);
  useEffect(() => () => engine.current.stop(), []);
  useEffect(() => {
    const id = tp.addListener(({ value }) => {
      cur.current = value;
      engine.current.setTarget(value);
    });
    return () => tp.removeListener(id);
  }, [tp]);
  useEffect(() => {
    if (segW > 0) engine.current.jump(cur.current);
  }, [segW, n]);
  useEffect(() => {
    tp.setValue(cur.current);
    if (segW > 0) engine.current.jump(cur.current);
  }, [depthOn]);
  useEffect(() => {
    if (!ctl) return;
    ctl.current = {
      follow: (p) => {
        tp.stopAnimation();
        tp.setValue(p);
      },
      goTo: (t) =>
        Animated.timing(tp, { toValue: t, duration: 230, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(),
    };
  }, [ctl, tp]);
  const h = useRef({});
  const drag = useRef({ base: 0, dx: 0, cur: 0 });
  h.current = { onChange, onDrag, segW, n };
  const finish = () => {
    animGrow(0);
    h.current.onDrag && h.current.onDrag(false);
    h.current.onChange(Math.max(0, Math.min(h.current.n - 1, Math.round(drag.current.cur))));
  };
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (_, g) => {
        tp.stopAnimation();
        const b = cur.current;
        drag.current = { base: b, dx: g.dx, cur: b };
        animGrow(1);
        h.current.onDrag && h.current.onDrag(true);
      },
      onPanResponderMove: (_, g) => {
        const d = drag.current;
        const seg = h.current.segW || 1;
        d.cur = Math.max(0, Math.min(h.current.n - 1, d.base + (g.dx - d.dx) / seg));
        tp.setValue(d.cur);
      },
      onPanResponderRelease: finish,
      onPanResponderTerminate: finish,
    })
  ).current;
  return (
    <View style={styles.segWrap}>
      <View
        style={styles.segPill}
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        {...pan.panHandlers}
        onTouchStart={() => animGrow(1)}
        onTouchEnd={() => animGrow(0)}
        onTouchCancel={() => animGrow(0)}
      >
        {segW > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.segThumb,
              !depthOn && FLAT_SHADOW,
              {
                top: Animated.add(
                  grow.interpolate({ inputRange: [0, 1], outputRange: [SEG_PAD, SEG_PAD - SEG_GROW] }),
                  Animated.multiply(squash, 0.5)
                ),
                height: Animated.subtract(
                  grow.interpolate({ inputRange: [0, 1], outputRange: [SEG_H, SEG_H + 2 * SEG_GROW] }),
                  squash
                ),
                left: Animated.subtract(pillL, grow.interpolate({ inputRange: [0, 1], outputRange: [0, SEG_GROW] })),
                width: Animated.add(pillW, grow.interpolate({ inputRange: [0, 1], outputRange: [0, 2 * SEG_GROW] })),
              },
            ]}
          >
            <GlassSheen r={40} size={{ w: Math.max(w, 480), h: SEG_H + 2 * SEG_GROW + 3 }} />
          </Animated.View>
        )}
        {options.map((o, i) => (
          <Btn key={o.key} style={styles.segItem} onPress={() => onChange(i)} activeOpacity={0.8}>
            <Text numberOfLines={1} style={styles.segText}>{tr(o.label)}</Text>
            <Animated.View
              key={depthOn ? 'g' : 'f'}
              pointerEvents="none"
              style={[
                styles.segOnLayer,
                { opacity: tp.interpolate({ inputRange: [i - 1, i, i + 1], outputRange: [0, 1, 0], extrapolate: 'clamp' }) },
              ]}
            >
              <Text numberOfLines={1} style={[styles.segText, styles.segTextOn]}>{tr(o.label)}</Text>
            </Animated.View>
          </Btn>
        ))}
      </View>
    </View>
  );
});

function Chips({ options, value, onChange, center, compact }) {
  return (
    <View style={{ height: compact ? 46 : 52 }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.chipRow, compact && styles.chipRowSm, center && { flexGrow: 1, justifyContent: 'center' }]}
      >
        {options.map((o) => {
          const on = value === o.key;
          return (
            <Btn
              key={o.key}
              style={[styles.chip, compact && styles.chipSm, on && styles.chipOn]}
              onPress={() => onChange(o.key)}
              activeOpacity={0.8}
            >
              <Text numberOfLines={1} style={[styles.chipText, compact && styles.chipTextSm, on && styles.chipTextOn]}>{tr(o.label)}</Text>
            </Btn>
          );
        })}
      </ScrollView>
    </View>
  );
}

function MetaItem({ icon, text }) {
  return (
    <View style={styles.metaItem}>
      <Ionicons name={icon} size={13} color={ic(icon)} />
      <Text style={styles.metaText}>{text}</Text>
    </View>
  );
}

function EmptyText({ children }) {
  return <Text style={styles.empty}>{typeof children === 'string' ? tr(children) : children}</Text>;
}

function RepoCard({ repo, onPress, flush }) {
  return (
    <Btn style={[styles.card, flush && { marginBottom: 0 }]} onPress={() => onPress(repo)} activeOpacity={0.8}>
      <View style={styles.cardIcon}>
        <Ionicons
          name={repo.isPrivate ? 'lock-closed-outline' : 'book-outline'}
          size={18}
          color={ic(repo.isPrivate ? 'lock-closed-outline' : 'book-outline')}
        />
      </View>
      <View style={{ flex: 1 }}>
        <View style={styles.rowCenter}>
          <Text style={styles.cardOwner} numberOfLines={1}>{repo.owner}</Text>
          {!!repo.isPrivate && (
            <View style={styles.tinyPill}>
              <Text style={styles.tinyPillText}>{tr('Privát')}</Text>
            </View>
          )}
        </View>
        <Text style={styles.cardTitle} numberOfLines={1}>{repo.name}</Text>
        <AText style={styles.cardDesc} numberOfLines={2}>{repo.desc}</AText>
        <View style={styles.metaRow}>
          <MetaItem icon="code-slash-outline" text={repo.lang} />
          <MetaItem icon="star-outline" text={fmt(repo.stars)} />
          <MetaItem icon="git-branch-outline" text={fmt(repo.forks)} />
          <Text style={styles.metaText}>{tr(repo.updated)}</Text>
        </View>
      </View>
    </Btn>
  );
}

function ReposScreen({ repos, filter, onFilter, onOpen, onSettings, onToggleWatch, onToggleStar, refreshing, onRefresh }) {
  const hdrInset = React.useContext(HeaderInsetContext);
  const [query, setQuery] = useState('');
  const [swiping, setSwiping] = useState(false);

  const list = repos.filter((r) => {
    const okFilter =
      filter === 'all' ||
      (filter === 'private' ? r.isPrivate : r.scope.includes(filter));
    const q = query.trim().toLowerCase();
    const okQuery =
      !q || `${r.owner}/${r.name} ${r.desc}`.toLowerCase().includes(q);
    return okFilter && okQuery;
  });
  const mine = list.filter((r) => r.scope.includes('mine'));
  const other = list.filter((r) => !r.scope.includes('mine'));

  const swipeKind = (r) => {
    const st = r.scope.includes('starred');
    const wa = r.scope.includes('watching');
    if (filter === 'watching') return wa ? 'watch' : null;
    if (filter === 'starred') return st ? 'star' : null;
    if (st) return 'star';
    return wa ? 'watch' : null;
  };
  const wrap = (r, card) => {
    const kind = swipeKind(r);
    if (!kind) return React.cloneElement(card, { key: r.id });
    return (
      <WatchSwipe
        key={r.id}
        item={r}
        mode={kind}
        watched={kind === 'watch'}
        onToggle={kind === 'star' ? onToggleStar : onToggleWatch}
        onSwipeLock={setSwiping}
        capBottom={8}
        capRadius={16}
      >
        {card}
      </WatchSwipe>
    );
  };

  return (
    <View style={styles.flex}>
      <PullScroll
        scrollEnabled={!swiping}
        contentContainerStyle={{ paddingBottom: 120 + BOTTOM_EXTRA }}
        topInset={hdrInset}
        refreshing={refreshing}
        onRefresh={onRefresh}
      >
        <SearchBar value={query} onChange={setQuery} placeholder="Keresés a repóid között" />
        <Chips options={REPO_FILTERS} value={filter} onChange={onFilter} />
        <View style={styles.listPad}>
          {list.length === 0 && <EmptyText>Nincs találat.</EmptyText>}
          {mine.length > 0 && (
            <>
              <SectionHeader title={T2('Saját repók', 'Your repos')} />
              {mine.map((r) =>
                wrap(
                  r,
                  <SwipeRepoCard
                    repo={r}
                    onPress={() => onOpen(repoSheet(r))}
                    onAction={onSettings}
                    icon="settings"
                    label={T2('Beállítások', 'Settings')}
                    color="rgba(120,120,120,0.6)"
                    onSwipeLock={setSwiping}
                  />
                )
              )}
            </>
          )}
          {other.length > 0 && (
            <>
              <View style={{ height: mine.length > 0 ? 10 : 0 }} />
              <SectionHeader title={T2('Csillagozott és figyelt', 'Starred and watched')} />
              {other.map((r) => wrap(r, <RepoCard repo={r} onPress={() => onOpen(repoSheet(r))} />))}
            </>
          )}
        </View>
      </PullScroll>
    </View>
  );
}

const SWIPE_COMMIT = 90;

const NotifCard = React.memo(function NotifCard({ n, onPress, onDone, done, keepOnToggle, onToggleImportant, important, onSwipeLock }) {
  const x = useRef(new Animated.Value(0)).current;
  const widthRef = useRef(Dimensions.get('window').width);
  const h = useRef({});
  const canDone = !!onDone && (!!done || !important);
  h.current = { n, onDone, keepOnToggle, onToggleImportant, onSwipeLock, done: !!done, canDone, canStar: !!onToggleImportant };

  const spring = () =>
    moveTo(x, { toValue: 0, useNativeDriver: false, speed: 22, bounciness: 6 }).start();

  const finish = (dx, vx) => {
    const c = h.current;
    if (c.canDone && (dx > SWIPE_COMMIT || (vx > 0.9 && dx > 40))) {
      if (c.keepOnToggle) {
        c.onDone(c.n, !c.done);
        spring();
        return;
      }
      Animated.timing(x, { toValue: widthRef.current, duration: 160, useNativeDriver: false }).start(() => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        c.onDone(c.n, !c.done);
        x.setValue(0);
      });
      return;
    }
    if (c.canStar && (dx < -SWIPE_COMMIT || (vx < -0.9 && dx < -40))) {
      const w = widthRef.current;
      Animated.timing(x, { toValue: -w, duration: 160, useNativeDriver: false }).start(() => {
        c.onToggleImportant(c.n);
        Animated.timing(x, { toValue: 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
      });
      return;
    }
    spring();
  };

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) =>
        Math.abs(g.dx) > 8 &&
        Math.abs(g.dx) > Math.abs(g.dy) * 1.3 &&
        (g.dx > 0 ? h.current.canDone : h.current.canStar),
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: () => {
        x.stopAnimation();
        h.current.onSwipeLock && h.current.onSwipeLock(true);
      },
      onPanResponderMove: (_, g) => {
        let dx = g.dx;
        if (!h.current.canDone) dx = Math.min(dx, 0);
        if (!h.current.canStar) dx = Math.max(dx, 0);
        x.setValue(dx);
      },
      onPanResponderRelease: (_, g) => {
        h.current.onSwipeLock && h.current.onSwipeLock(false);
        finish(g.dx, g.vx);
      },
      onPanResponderTerminate: () => {
        h.current.onSwipeLock && h.current.onSwipeLock(false);
        spring();
      },
    })
  ).current;

  const GAP = 6;
  const readW = x.interpolate({ inputRange: [0, GAP, 1000], outputRange: [0, 0, 1000 - GAP], extrapolateLeft: 'clamp' });
  const starW = x.interpolate({ inputRange: [-1000, -GAP, 0], outputRange: [1000 - GAP, 0, 0], extrapolateRight: 'clamp' });
  const readOpacity = x.interpolate({ inputRange: [0, 40], outputRange: [0, 1], extrapolate: 'clamp' });
  const starOpacity = x.interpolate({ inputRange: [-40, 0], outputRange: [1, 0], extrapolate: 'clamp' });
  const readScale = x.interpolate({ inputRange: [SWIPE_COMMIT - 14, SWIPE_COMMIT], outputRange: [1, 1.15], extrapolate: 'clamp' });
  const starScale = x.interpolate({ inputRange: [-SWIPE_COMMIT, -SWIPE_COMMIT + 14], outputRange: [1.15, 1], extrapolate: 'clamp' });

  return (
    <View
      style={{ marginBottom: 6 }}
      onLayout={(e) => {
        widthRef.current = e.nativeEvent.layout.width;
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={[styles.swipeCap, { left: 0, width: readW, opacity: readOpacity, backgroundColor: 'rgba(22,163,74,0.6)' }]}
      >
        <Animated.View style={[styles.swipeCapInner, { transform: [{ scale: readScale }] }]}>
          <Ionicons name={done ? 'arrow-undo' : 'checkmark-circle'} size={22} color="#ffffff" />
          <Text style={styles.swipeCapLabel} numberOfLines={1}>{tr(done ? 'Visszaállítás' : 'Kész')}</Text>
        </Animated.View>
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[styles.swipeCap, { right: 0, width: starW, opacity: starOpacity, backgroundColor: 'rgba(245,158,11,0.6)' }]}
      >
        <Animated.View style={[styles.swipeCapInner, { transform: [{ scale: starScale }] }]}>
          <Ionicons name={important ? 'star-outline' : 'star'} size={21} color="#ffffff" />
          <Text style={styles.swipeCapLabel} numberOfLines={1}>{tr(important ? 'Nem fontos' : 'Fontos')}</Text>
        </Animated.View>
      </Animated.View>
      <Animated.View style={{ transform: [{ translateX: x }] }} {...pan.panHandlers}>
        <Btn
          style={[styles.card, { marginBottom: 0 }, important && { borderColor: '#6b531a' }, !!done && { opacity: 0.7 }]}
          onPress={() => onPress(n)}
          activeOpacity={0.8}
        >
          <View style={styles.cardIcon}>
            <Ionicons
              name={REASON_ICON[n.reason] || 'notifications-outline'}
              size={18}
              color={ic(REASON_ICON[n.reason] || 'notifications-outline')}
            />
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.rowCenter}>
              <Text style={[styles.cardOwner, { flex: 1 }]} numberOfLines={1}>{n.repo}</Text>
              {!!important && <Ionicons name="star" size={14} color="#ffb74d" style={{ marginRight: 6 }} />}
              {n.unread && <View style={styles.unreadDot} />}
            </View>
            <AText style={[styles.cardTitle, !n.unread && { fontWeight: '400' }]} numberOfLines={2}>{n.title}</AText>
            <View style={styles.metaRow}>
              <Text style={[styles.metaText, { color: C.soft, fontWeight: n.unread ? '700' : '400' }]}>{tr(n.meta)}</Text>
              <Text style={styles.metaText}>{tr(n.time)}</Text>
            </View>
          </View>
        </Btn>
      </Animated.View>
    </View>
  );
});

function NotificationsScreen({ notifs, onOpenNotif, onToggleDone, doneSet, onToggleImportant, importantSet, refreshing, onRefresh }) {
  const hdrInset = React.useContext(HeaderInsetContext);
  const [filter, setFilter] = useState('all');
  const [swiping, setSwiping] = useState(false);

  const isDone = (n) => doneSet.has(String(n.id));
  const active = notifs.filter((n) => !isDone(n));
  const unreadCount = notifs.filter((n) => n.unread).length;
  const importantCount = active.filter((n) => importantSet.has(String(n.id))).length;
  const doneCount = notifs.length - active.length;
  const options = [
    { key: 'all', label: 'Mind' },
    { key: 'unread', label: `Olvasatlan (${unreadCount})` },
    { key: 'important', label: `Fontos (${importantCount})` },
    { key: 'done', label: `Kész (${doneCount})` },
    { key: 'review', label: 'Review' },
    { key: 'mention', label: 'Említés' },
  ];

  const list = (filter === 'done' ? notifs.filter(isDone) : filter === 'unread' ? notifs : active).filter((n) => {
    if (filter === 'done' || filter === 'all') return true;
    if (filter === 'unread') return n.unread;
    if (filter === 'important') return importantSet.has(String(n.id));
    return n.reason === filter;
  });

  return (
    <View style={styles.flex}>
      <PullScroll
        scrollEnabled={!swiping}
        contentContainerStyle={{ paddingBottom: 120 + BOTTOM_EXTRA }}
        topInset={hdrInset}
        refreshing={refreshing}
        onRefresh={onRefresh}
      >
        <Chips options={options} value={filter} onChange={setFilter} />
        <View style={styles.listPad}>
          {list.length === 0 ? (
            <EmptyText>Nincs itt semmi.</EmptyText>
          ) : (
            list.map((n) => (
              <NotifCard
                key={n.id}
                n={n}
                onPress={onOpenNotif}
                onDone={onToggleDone}
                done={isDone(n)}
                keepOnToggle={filter === 'unread'}
                onToggleImportant={onToggleImportant}
                important={importantSet.has(String(n.id))}
                onSwipeLock={setSwiping}
              />
            ))
          )}
        </View>
      </PullScroll>
    </View>
  );
}

const SwipeRepoCard = React.memo(function SwipeRepoCard({ repo, onPress, onAction, icon, label, color, slideOut, onSwipeLock }) {
  const x = useRef(new Animated.Value(0)).current;
  const widthRef = useRef(Dimensions.get('window').width);
  const h = useRef({});
  h.current = { repo, onAction, slideOut, onSwipeLock };
  const spring = () => moveTo(x, { toValue: 0, useNativeDriver: false, speed: 22, bounciness: 6 }).start();
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => g.dx > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.3,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: () => {
        x.stopAnimation();
        h.current.onSwipeLock && h.current.onSwipeLock(true);
      },
      onPanResponderMove: (_, g) => x.setValue(Math.max(g.dx, 0)),
      onPanResponderRelease: (_, g) => {
        h.current.onSwipeLock && h.current.onSwipeLock(false);
        if (g.dx > SWIPE_COMMIT || (g.vx > 0.9 && g.dx > 40)) {
          if (h.current.slideOut) {
            Animated.timing(x, { toValue: widthRef.current, duration: 160, useNativeDriver: false }).start(() => {
              LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
              h.current.onAction(h.current.repo);
              x.setValue(0);
            });
          } else {
            h.current.onAction(h.current.repo);
            spring();
          }
        } else {
          spring();
        }
      },
      onPanResponderTerminate: () => {
        h.current.onSwipeLock && h.current.onSwipeLock(false);
        spring();
      },
    })
  ).current;
  const GAP = 6;
  const capW = x.interpolate({ inputRange: [0, GAP, 1000], outputRange: [0, 0, 1000 - GAP], extrapolateLeft: 'clamp' });
  const capOpacity = x.interpolate({ inputRange: [0, 40], outputRange: [0, 1], extrapolate: 'clamp' });
  const capScale = x.interpolate({ inputRange: [SWIPE_COMMIT - 14, SWIPE_COMMIT], outputRange: [1, 1.15], extrapolate: 'clamp' });
  return (
    <View
      style={{ marginBottom: 8 }}
      onLayout={(e) => {
        widthRef.current = e.nativeEvent.layout.width;
      }}
    >
      <Animated.View pointerEvents="none" style={[styles.swipeCap, { left: 0, width: capW, opacity: capOpacity, backgroundColor: color }]}>
        <Animated.View style={[styles.swipeCapInner, { transform: [{ scale: capScale }] }]}>
          <Ionicons name={icon} size={21} color="#ffffff" />
          <Text style={styles.swipeCapLabel} numberOfLines={1}>{label}</Text>
        </Animated.View>
      </Animated.View>
      <Animated.View style={{ transform: [{ translateX: x }] }} {...pan.panHandlers}>
        <RepoCard repo={repo} onPress={onPress} flush />
      </Animated.View>
    </View>
  );
});

function usePinnedRepos() {
  const [pinnedKeys, setPinnedKeys] = useState([]);
  const loaded = useRef(false);
  useEffect(() => {
    let alive = true;
    loadPinned().then((keys) => {
      if (!alive) return;
      setPinnedKeys((cur) => Array.from(new Set([...keys, ...cur])));
      loaded.current = true;
    });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (loaded.current) savePinned(pinnedKeys);
  }, [pinnedKeys]);
  const togglePin = useCallback((r) => {
    const k = `${r.owner}/${r.name}`;
    setPinnedKeys((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]));
  }, []);
  return { pinnedKeys, setPinnedKeys, togglePin };
}

function useWatchedRepos(token) {
  const [watched, setWatched] = useState([]);
  useEffect(() => {
    if (!token) return undefined;
    let alive = true;
    ghGetAll('/user/subscriptions', token, 2)
      .then((list) => {
        if (!alive) return;
        setWatched(
          list
            .filter((r) => r && r.owner && r.name)
            .map((r) => ({
              id: `w${r.id}`,
              owner: r.owner.login,
              name: r.name,
              desc: r.description || '',
              lang: r.language || '–',
              stars: r.stargazers_count || 0,
              forks: r.forks_count || 0,
              updated: fmtDate(r.pushed_at || r.updated_at) || '',
              isPrivate: !!r.private,
              scope: ['watching'],
              url: r.html_url,
            }))
        );
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [token]);
  return { watched, setWatched };
}

function HomeScreen({
  repos,
  notifs,
  onOpen,
  onOpenNotif,
  onToggleDone,
  doneSet,
  onToggleImportant,
  importantSet,
  onSeeRepos,
  onSeeNotifs,
  refreshing,
  onRefresh,
  pinnedKeys,
  onTogglePin,
}) {
  const hdrInset = React.useContext(HeaderInsetContext);
  const [swiping, setSwiping] = useState(false);
  const notifList = notifs.filter((n) => !doneSet.has(String(n.id))).sort((a, b) => Number(b.unread) - Number(a.unread)).slice(0, 4);

  const [pinOpen, setPinOpen] = useState(false);
  const pinnedRepos = pinnedKeys
    .map((k) => repos.find((r) => `${r.owner}/${r.name}` === k))
    .filter(Boolean);
  const togglePin = onTogglePin;

  return (
    <View style={styles.flex}>
      <PullScroll
        scrollEnabled={!swiping}
        contentContainerStyle={{ paddingBottom: 120 + BOTTOM_EXTRA }}
        topInset={hdrInset}
        refreshing={refreshing}
        onRefresh={onRefresh}
        chipInset={16}
      >
        <View style={styles.listPad}>
          <SectionHeader
            title="Repók"
            action="Mind"
            onAction={onSeeRepos}
            extraIcon="pin-outline"
            extraLabel={T2('Kitűzés', 'Pin')}
            onExtra={() => setPinOpen(true)}
          />
          {repos.length === 0 && <EmptyText>Nincs még repód.</EmptyText>}
          {repos.length > 0 && pinnedRepos.length === 0 && (
            <Btn style={styles.cmpDrop} onPress={() => setPinOpen(true)} activeOpacity={0.8}>
              <Ionicons name="pin-outline" size={30} color={ic('pin-outline')} />
              <Text style={styles.cmpDropText}>{T2('Még nincs kitűzve semmi', 'Nothing pinned yet')}</Text>
              <Text style={styles.cmpDropHint}>
                {T2('Koppints ide, és válaszd ki, melyik repók jelenjenek meg a kezdőoldalon.', 'Tap here and choose which repos show up on the home page.')}
              </Text>
            </Btn>
          )}
          {pinnedRepos.map((r) => (
            <SwipeRepoCard
              key={r.id}
              repo={r}
              onPress={() => onOpen(repoSheet(r))}
              onAction={togglePin}
              icon="pin"
              label={T2('Levétel', 'Unpin')}
              color="rgba(220,60,60,0.6)"
              slideOut
              onSwipeLock={setSwiping}
            />
          ))}

          {notifList.length > 0 && (
            <>
              <SectionHeader title="Értesítések" action="Mind" onAction={onSeeNotifs} />
              {notifList.map((n) => (
                <NotifCard
                  key={n.id}
                  n={n}
                  onPress={onOpenNotif}
                  onDone={onToggleDone}
                  onToggleImportant={onToggleImportant}
                  important={importantSet.has(String(n.id))}
                  onSwipeLock={setSwiping}
                />
              ))}
            </>
          )}
        </View>
      </PullScroll>
      <PinPicker visible={pinOpen} repos={repos} pinnedKeys={pinnedKeys} onToggle={togglePin} onClose={() => setPinOpen(false)} />
    </View>
  );
}

function PinPicker({ visible, repos, pinnedKeys, onToggle, onClose }) {
  const drag = useSheetDrag(onClose, visible);
  const [q, setQ] = useState('');
  useEffect(() => {
    if (!visible) setQ('');
  }, [visible]);
  const needle = q.trim().toLowerCase();
  const list = repos.filter((r) => !needle || `${r.owner}/${r.name}`.toLowerCase().includes(needle));
  const groups = [
    { key: 'mine', label: T2('Saját repók', 'Your repos'), items: list.filter((r) => r.scope.includes('mine')) },
    { key: 'other', label: T2('Csillagozott és figyelt', 'Starred and watched'), items: list.filter((r) => !r.scope.includes('mine')) },
  ];
  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1 }}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.7)', opacity: drag.dim }]} />
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <Animated.View style={[styles.sheet, { transform: [{ translateY: drag.y }] }]} {...drag.pan.panHandlers}>
          <SheetGrab drag={drag} />
          <View style={styles.rowCenter}>
            <Text style={[styles.sheetTitle, { flex: 1, marginTop: 0 }]}>{T2('Repók kitűzése', 'Pin repos')}</Text>
            <Text style={styles.listRowSub}>{pinnedKeys.length} {T2('kitűzve', 'pinned')}</Text>
          </View>
          <TextInput
            style={styles.formInput}
            value={q}
            onChangeText={setQ}
            placeholder={T2('Keresés a repóid között', 'Search your repos')}
            placeholderTextColor={C.muted}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <ScrollView style={[styles.sheetList, { maxHeight: 380 }]} keyboardShouldPersistTaps="handled">
            {list.length === 0 && <EmptyText>Nincs találat.</EmptyText>}
            {groups.map((g) =>
              g.items.length === 0 ? null : (
                <View key={g.key}>
                  <Text style={[styles.filterLabel, { marginTop: 14, marginBottom: 2 }]}>{g.label}</Text>
                  {g.items.map((r) => {
                    const on = pinnedKeys.includes(`${r.owner}/${r.name}`);
                    return (
                      <Btn key={r.id} style={styles.listRow} onPress={() => onToggle(r)} activeOpacity={0.8}>
                        <Ionicons
                          name={r.isPrivate ? 'lock-closed-outline' : 'book-outline'}
                          size={18}
                          color={ic(r.isPrivate ? 'lock-closed-outline' : 'book-outline')}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.listRowTitle} numberOfLines={1}>{r.name}</Text>
                          <Text style={styles.listRowSub} numberOfLines={1}>{r.owner}</Text>
                        </View>
                        <Ionicons name={on ? 'pin' : 'pin-outline'} size={20} color={on ? ic('pin') : C.dim} />
                      </Btn>
                    );
                  })}
                </View>
              )
            )}
          </ScrollView>
          <Btn style={styles.primaryBtn} onPress={onClose}>
            <Text style={styles.primaryBtnText}>{tr('Kész')}</Text>
          </Btn>
        </Animated.View>
      </View>
    </Modal>
  );
}

const EXPLORE_RANGES = [
  { key: 'day', label: 'Ma', days: 1 },
  { key: 'week', label: 'Ezen a héten', days: 7 },
  { key: 'month', label: 'Ebben a hónapban', days: 30 },
];

const EXPLORE_VIEWS = [
  { key: 'activity', label: 'Tevékenység' },
  { key: 'trending', label: 'Felkapott' },
];

const EXPLORE_LANGS = [
  { key: 'all', label: 'Minden nyelv' },
  ...['JavaScript', 'TypeScript', 'Python', 'Go', 'Rust', 'Kotlin', 'Swift', 'Java', 'C++', 'C#', 'Dart', 'PHP', 'Ruby'].map(
    (l) => ({ key: l, label: l })
  ),
];

const LANG_COLORS = {
  JavaScript: '#f1e05a', TypeScript: '#3178c6', Python: '#3572A5', Rust: '#dea584', Go: '#00ADD8',
  Kotlin: '#A97BFF', Swift: '#F05138', Java: '#b07219', C: '#555555', 'C++': '#f34b7d', 'C#': '#178600',
  Ruby: '#701516', PHP: '#4F5D95', Dart: '#00B4AB', Shell: '#89e051', HTML: '#e34c26', CSS: '#663399',
  Vue: '#41b883', Svelte: '#ff3e00', Lua: '#000080', Zig: '#ec915c', Scala: '#c22d40', Elixir: '#6e4a7e',
  Haskell: '#5e5086', 'Objective-C': '#438eff', Dockerfile: '#384d54', Nix: '#7e7eff', R: '#198CE7',
  'Jupyter Notebook': '#DA5B0B', PowerShell: '#012456', Perl: '#0298c3', Makefile: '#427819',
  Assembly: '#6E4C13', 'Vim Script': '#199f4b', Clojure: '#db5855', Julia: '#a270ba', MATLAB: '#e16737',
};
const langColor = (l) => LANG_COLORS[l] || '#8a8a8a';

const GH_EXPLORE_RAW = 'https://raw.githubusercontent.com/github/explore/main';
const topicLogo = (name) => `${GH_EXPLORE_RAW}/topics/${name}/${name}.png`;
const collectionImg = (slug) => `${GH_EXPLORE_RAW}/collections/${slug}/${slug}.png`;
const avatarOf = (login) => `https://github.com/${login}.png?size=80`;
const PERIOD_TEXT = { day: 'ma', week: 'ezen a héten', month: 'ebben a hónapban' };

const EXPLORE_NOTES = {
  repos: '',
  devs: 'A felkapott repók mögött álló fejlesztők és szervezetek.',
  topics: 'A GitHub kiemelt témái.',
  collections: 'Válogatások egy-egy témában.',
};

const EXPLORE_COLLECTIONS = [
  { slug: 'machine-learning', title: 'Machine learning', desc: 'Algoritmusok, amelyek adatokból jósolnak: eszközök és könyvtárak a gépi tanuláshoz.', en: 'Algorithms that make data-based predictions: tools and libraries for machine learning.' },
  { slug: 'front-end-javascript-frameworks', title: 'Front-end JavaScript frameworks', desc: 'Eszközök, amelyekkel egyoldalas alkalmazásokat építhetsz.', en: 'Tools that help you build single-page applications.' },
  { slug: 'devops-tools', title: 'DevOps tools', desc: 'Szerverek kezeléséhez és magabiztosabb, gyakoribb telepítéshez.', en: 'Manage servers and deploy more often with more confidence.' },
  { slug: 'design-essentials', title: 'Design essentials', desc: 'A web legjobb dizájnkönyvtárai lenyűgöző termékekhez.', en: 'The best design libraries on the web for stunning products.' },
  { slug: 'clean-code-linters', title: 'Clean code linters', desc: 'Ellenőrizd, hogy a kódod megfelel a stílusútmutatónak.', en: 'Make sure your code matches your style guide.' },
  { slug: 'open-source-organizations', title: 'Open source organizations', desc: 'Kormányoktól a diákklubokig: csoportok, amelyek a GitHubon dolgoznak együtt.', en: 'From governments to student clubs: groups collaborating on GitHub.' },
  { slug: 'open-data', title: 'Open data', desc: 'Nyílt, géppel olvasható adathalmazok közzététele és közös munka a GitHubon.', en: 'Store, publish and collaborate on open, machine-readable datasets.' },
  { slug: 'open-journalism', title: 'Open journalism', desc: 'Így használják a szerkesztőségek és az adatújságírók a nyílt forráskódot.', en: 'How newsrooms and data journalists use open source.' },
  { slug: 'government-apps', title: 'Government apps', desc: 'Kormányok által készített oldalak, appok és eszközök.', en: 'Sites, apps and tools built by governments around the world.' },
  { slug: 'music', title: 'Music', desc: 'Zenei témájú repók.', en: 'Musically themed repositories.' },
  { slug: 'hacking-minecraft', title: 'Hacking Minecraft', desc: 'Vidd tovább a Minecraftot ezekkel a projektekkel.', en: 'Take Minecraft further with these projects.' },
  { slug: 'javascript-game-engines', title: 'JavaScript Game Engines', desc: 'JavaScript játékmotorok böngészős játékokhoz.', en: 'JavaScript game engines for browser games.' },
  { slug: 'github-browser-extensions', title: 'GitHub Browser Extensions', desc: 'Hasznos böngészőbővítmények a GitHub személyre szabásához.', en: 'Useful browser extensions to personalize GitHub.' },
  { slug: 'github-pages-examples', title: 'GitHub Pages examples', desc: 'Remek példák GitHub Pages projektekre.', en: 'Fine examples of projects using GitHub Pages.' },
  { slug: 'made-in-africa', title: 'Made in Africa', desc: 'Afrikai fejlesztők projektjei.', en: 'Projects made by developers in Africa.' },
];

const FALLBACK_TOPICS = [
  'javascript', 'python', 'react', 'react-native', 'machine-learning', 'android', 'rust', 'docker',
  'linux', 'api', 'game-development', 'security',
].map((n) => ({ name: n, title: n, desc: '', logo: topicLogo(n) }));

const sinceDate = (days) => new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);

async function fetchTrending(token, rangeKey, lang) {
  const r = EXPLORE_RANGES.find((x) => x.key === rangeKey) || EXPLORE_RANGES[1];
  let q = `created:>${sinceDate(r.days)}`;
  if (lang) q += ` language:"${lang}"`;
  const d = await ghGet(`/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=30`, token);
  return ((d && d.items) || [])
    .filter((x) => x && x.owner)
    .map((x) => ({ ...repoToFeed(x), trend: r.label, period: r.key, ownerType: x.owner.type }));
}

async function fetchByQuery(token, q) {
  const d = await ghGet(`/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=30`, token);
  return ((d && d.items) || []).filter((x) => x && x.owner).map(repoToFeed);
}

async function fetchCollectionRepos(token, slug) {
  const res = await fetch(`${GH_EXPLORE_RAW}/collections/${slug}/index.md`);
  if (!res.ok) {
    const e = new Error(String(res.status));
    e.status = res.status;
    throw e;
  }
  const md = await res.text();
  const fm = md.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const head = fm ? fm[1] : md;
  const re = /^[ \t]*-[ \t]+["']?([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)["']?[ \t]*\r?$/gm;
  const names = [];
  let m;
  while ((m = re.exec(head)) && names.length < 30) {
    if (names.indexOf(m[1]) === -1) names.push(m[1]);
  }
  const out = [];
  for (let i = 0; i < names.length; i += 6) {
    const part = await Promise.all(
      names.slice(i, i + 6).map((n) =>
        ghGet(`/repos/${n}`, token)
          .then((r) => (r && r.owner ? repoToFeed(r) : null))
          .catch(() => null)
      )
    );
    part.forEach((x) => x && out.push(x));
  }
  return out;
}

async function fetchFeaturedTopics(token) {
  const d = await ghGet('/search/topics?q=is:featured&per_page=30', token);
  return ((d && d.items) || []).map((t) => ({
    name: t.name,
    title: t.display_name || t.name,
    desc: t.short_description || '',
    logo: t.logo_url || topicLogo(t.name),
  }));
}

function trendingDevs(list) {
  const m = new Map();
  list.forEach((f) => {
    const cur = m.get(f.owner) || { login: f.owner, avatar: f.avatar, type: f.ownerType, stars: 0, top: f };
    cur.stars += f.stars;
    if (f.stars > cur.top.stars) cur.top = f;
    m.set(f.owner, cur);
  });
  return Array.from(m.values()).sort((a, b) => b.stars - a.stars);
}

const demoHue = (str) => {
  let h = 0;
  const t = String(str || '');
  for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 360;
  return h;
};
const hslHex = (h, sat, lig) => {
  const sN = sat / 100;
  const lN = lig / 100;
  const k = (n) => (n + h / 30) % 12;
  const a = sN * Math.min(lN, 1 - lN);
  const f = (n) => Math.round(255 * (lN - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
  return `#${[f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};
const isDemoImg = (u) => String(u || '').indexOf('demo:') === 0;

function DemoBanner({ owner, name }) {
  const h = demoHue(`${owner}/${name}`);
  const c1 = hslHex(h, 55, 24);
  const c2 = hslHex((h + 45) % 360, 60, 11);
  const ac = hslHex((h + 20) % 360, 75, 62);
  const gid = `db${h}`;
  return (
    <View style={[styles.feedBanner, { overflow: 'hidden' }]}>
      <Svg width="100%" height="100%" viewBox="0 0 640 320" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={c1} />
            <Stop offset="1" stopColor={c2} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="640" height="320" fill={`url(#${gid})`} />
        <Circle cx="540" cy="70" r="120" fill={ac} opacity="0.2" />
        <Circle cx="610" cy="300" r="90" fill={ac} opacity="0.14" />
        <Circle cx="70" cy="340" r="110" fill="#ffffff" opacity="0.06" />
        <SvgText x="40" y="150" fill="#ffffff" fontSize="44" fontWeight="800">{String(name || '')}</SvgText>
        <SvgText x="40" y="192" fill="#ffffff" opacity="0.7" fontSize="24">{String(owner || '')}</SvgText>
        <Rect x="40" y="224" width="64" height="6" rx="3" fill={ac} />
      </Svg>
    </View>
  );
}

function GhAvatar({ uri, login, size, square, style }) {
  const [bad, setBad] = useState(false);
  useEffect(() => {
    setBad(false);
  }, [uri]);
  const box = { width: size, height: size, borderRadius: square ? Math.round(size * 0.22) : size / 2 };
  if (!uri || bad || isDemoImg(uri)) {
    const demo = isDemoImg(uri);
    return (
      <View style={[styles.ghAvatarFallback, box, demo && { backgroundColor: hslHex(demoHue(login), 45, 32) }, style]}>
        <Text style={[styles.ownerAvatarText, demo && { color: '#ffffff', fontSize: Math.max(11, Math.round(size * 0.42)) }]}>
          {String(login || '?')[0].toUpperCase()}
        </Text>
      </View>
    );
  }
  return <Image source={{ uri }} style={[styles.ghAvatar, box, style]} onError={() => setBad(true)} />;
}

const CONTRIB_CACHE = new Map();
const CONTRIB_WAIT = [];
let CONTRIB_ACTIVE = 0;
function loadContribs(token, owner, name) {
  const key = `${owner}/${name}`;
  if (CONTRIB_CACHE.has(key)) return CONTRIB_CACHE.get(key);
  const p = new Promise((resolve) => {
    const run = () => {
      CONTRIB_ACTIVE += 1;
      ghGet(`/repos/${owner}/${name}/contributors?per_page=5`, token)
        .then(
          (d) =>
            resolve(
              Array.isArray(d)
                ? d
                    .filter((c) => c && c.login && c.avatar_url)
                    .slice(0, 5)
                    .map((c) => ({ login: c.login, avatar: c.avatar_url }))
                : []
            ),
          () => resolve([])
        )
        .then(() => {
          CONTRIB_ACTIVE -= 1;
          const next = CONTRIB_WAIT.shift();
          if (next) next();
        });
    };
    if (CONTRIB_ACTIVE < 4) run();
    else CONTRIB_WAIT.push(run);
  });
  CONTRIB_CACHE.set(key, p);
  return p;
}

function BuiltBy({ token, owner, name }) {
  const [list, setList] = useState(null);
  useEffect(() => {
    let ok = true;
    loadContribs(token, owner, name).then((l) => {
      if (ok) setList(l);
    });
    return () => {
      ok = false;
    };
  }, [token, owner, name]);
  if (!list || list.length === 0) return null;
  return (
    <View style={styles.builtRow}>
      <Text style={styles.builtLabel}>{tr('Készítők')}</Text>
      {list.map((c) => (
        <GhAvatar key={c.login} uri={c.avatar} login={c.login} size={22} style={styles.builtAvatar} />
      ))}
    </View>
  );
}

const BANNERS = new Map();
const bannerSubs = new Map();
let bannerQueue = [];
let bannerTimer = null;
let bannerToken = null;

async function flushBanners() {
  bannerTimer = null;
  const batch = bannerQueue.splice(0, 30);
  if (bannerQueue.length) bannerTimer = setTimeout(flushBanners, 150);
  if (!batch.length) return;
  const query =
    'query{' +
    batch
      .map((k, i) => {
        const j = k.indexOf('/');
        return `r${i}:repository(owner:${JSON.stringify(k.slice(0, j))},name:${JSON.stringify(k.slice(j + 1))}){usesCustomOpenGraphImage openGraphImageUrl}`;
      })
      .join(' ') +
    '}';
  let data = null;
  try {
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: { Authorization: `Bearer ${bannerToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
    });
    const d = await res.json();
    data = d && d.data;
  } catch (e) {
    data = null;
  }
  batch.forEach((k, i) => {
    const r = data && data[`r${i}`];
    BANNERS.set(k, r && r.usesCustomOpenGraphImage && r.openGraphImageUrl ? r.openGraphImageUrl : '');
    (bannerSubs.get(k) || []).forEach((f) => f());
    bannerSubs.delete(k);
  });
}

function useRepoBanner(token, owner, name) {
  const [, bump] = useState(0);
  const key = `${owner}/${name}`;
  useEffect(() => {
    if (!token || !owner || !name || BANNERS.has(key)) return undefined;
    const fn = () => bump((n) => n + 1);
    const subs = bannerSubs.get(key) || [];
    subs.push(fn);
    bannerSubs.set(key, subs);
    if (!bannerQueue.includes(key)) bannerQueue.push(key);
    bannerToken = token;
    if (!bannerTimer) bannerTimer = setTimeout(flushBanners, 60);
    return () => {
      const cur = bannerSubs.get(key);
      if (cur) bannerSubs.set(key, cur.filter((f) => f !== fn));
    };
  }, [key, token]);
  return BANNERS.get(key) || '';
}

const StarButton = React.memo(function StarButton({ starred, onPress, style }) {
  const on = useRef(new Animated.Value(starred ? 1 : 0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  const [wOff, setWOff] = useState(0);
  const [wOn, setWOn] = useState(0);
  const labelOff = tr('Csillag');
  const labelOn = tr('Csillagozva');
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    moveTo(on, { toValue: starred ? 1 : 0, stiffness: 190, damping: 20, mass: 0.9, useNativeDriver: false }).start();
    pop.setValue(starred ? 0.5 : 1.3);
    moveTo(pop, { toValue: 1, stiffness: 230, damping: 8, mass: 0.8, useNativeDriver: true }).start();
  }, [starred]);
  const ready = wOff > 0 && wOn > 0;
  const hidden = { position: 'absolute', opacity: 0, left: 0, top: 0, flexShrink: 0 };
  const spin = pop.interpolate({ inputRange: [0.5, 1, 1.3], outputRange: ['-40deg', '0deg', '18deg'] });
  const col = ic('star-outline');
  return (
    <Btn style={[styles.starBtn, style]} onPress={onPress} activeOpacity={0.8}>
      <Animated.View pointerEvents="none" style={[styles.starFill, { opacity: on }]} />
      <Animated.View style={{ width: 15, height: 15, transform: [{ scale: pop }, { rotate: spin }] }}>
        <Animated.View style={{ position: 'absolute', opacity: on.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }}>
          <Ionicons name="star-outline" size={15} color={col} />
        </Animated.View>
        <Animated.View style={{ position: 'absolute', opacity: on }}>
          <Ionicons name="star" size={15} color={col} />
        </Animated.View>
      </Animated.View>
      {ready ? (
        <Animated.View style={{ height: 16, justifyContent: 'center', width: on.interpolate({ inputRange: [0, 1], outputRange: [wOff, wOn] }) }}>
          <Animated.Text
            numberOfLines={1}
            style={[styles.starBtnText, { position: 'absolute', opacity: on.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}
          >
            {labelOff}
          </Animated.Text>
          <Animated.Text numberOfLines={1} style={[styles.starBtnText, { position: 'absolute', opacity: on }]}>
            {labelOn}
          </Animated.Text>
        </Animated.View>
      ) : (
        <Text style={styles.starBtnText}>{starred ? labelOn : labelOff}</Text>
      )}
      <Text
        key={`a${labelOff}`}
        pointerEvents="none"
        numberOfLines={1}
        style={[styles.starBtnText, hidden]}
        onLayout={(e) => setWOff(Math.ceil(e.nativeEvent.layout.width))}
      >
        {labelOff}
      </Text>
      <Text
        key={`b${labelOn}`}
        pointerEvents="none"
        numberOfLines={1}
        style={[styles.starBtnText, hidden]}
        onLayout={(e) => setWOn(Math.ceil(e.nativeEvent.layout.width))}
      >
        {labelOn}
      </Text>
    </Btn>
  );
});

const FeedCard = React.memo(function FeedCard({ item, starred, watched, delta, onToggleStar, onPress, onOwner, token }) {
  const avatarUri = item.avatar || avatarOf(item.owner);
  const stars = item.stars + (delta || 0);
  const periodText = item.period
    ? `${fmt(item.stars)} ${tr('csillag')} ${tr(PERIOD_TEXT[item.period] || '')}`.trim()
    : '';
  const bannerUrl = useRepoBanner(token, item.owner, item.name);
  const [bannerBad, setBannerBad] = useState(false);
  return (
    <Btn style={styles.feedCard} onPress={() => onPress(item)} activeOpacity={0.85}>
      {!!item.demoArt && <DemoBanner owner={item.owner} name={item.name} />}
      {!!bannerUrl && !bannerBad && (
        <Image
          source={{ uri: bannerUrl }}
          style={styles.feedBanner}
          resizeMode="cover"
          onError={() => setBannerBad(true)}
        />
      )}
      <View style={styles.rowCenter}>
        {onOwner ? (
          <Btn onPress={() => onOwner(item.owner)}>
            <GhAvatar uri={avatarUri} login={item.owner} size={34} />
          </Btn>
        ) : (
          <GhAvatar uri={avatarUri} login={item.owner} size={34} />
        )}
        <Text style={styles.ghTitle} numberOfLines={2}>
          <Text style={styles.ghTitleOwner}>{`${item.owner} / `}</Text>
          {item.name}
        </Text>
        <StarButton starred={starred} onPress={() => onToggleStar(item)} />
      </View>

      {!!item.desc && <AText style={styles.feedDesc} numberOfLines={3}>{item.desc}</AText>}

      {item.topics && item.topics.length > 0 && (
        <View style={styles.topicRow}>
          {item.topics.map((t) => (
            <View key={t} style={styles.ghTopic}>
              <Text style={styles.ghTopicText}>{t}</Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.ghMeta}>
        {!!item.lang && item.lang !== '–' && (
          <View style={styles.metaItem}>
            <View style={[styles.langDot, { backgroundColor: langColor(item.lang) }]} />
            <Text style={styles.metaText}>{item.lang}</Text>
          </View>
        )}
        <MetaItem icon="star-outline" text={fmt(stars)} />
        <MetaItem icon="git-branch-outline" text={fmt(item.forks)} />
        {!!periodText && <MetaItem icon="trending-up-outline" text={periodText} />}
        {!!watched && <MetaItem icon="eye-outline" text={tr('Figyelt')} />}
      </View>

      <BuiltBy token={token} owner={item.owner} name={item.name} />
    </Btn>
  );
});

const WatchSwipe = React.memo(function WatchSwipe({ item, watched, onToggleWatch, onToggle, mode = 'watch', onSwipeLock, capBottom = 10, capRadius = 18, children }) {
  const x = useRef(new Animated.Value(0)).current;
  const widthRef = useRef(Dimensions.get('window').width);
  const h = useRef({});
  h.current = { item, watched: !!watched, onToggleWatch: onToggle || onToggleWatch, onSwipeLock };

  const spring = () =>
    moveTo(x, { toValue: 0, useNativeDriver: false, speed: 22, bounciness: 6 }).start();

  const finish = (dx, vx) => {
    const c = h.current;
    if (dx < -SWIPE_COMMIT || (vx < -0.9 && dx < -40)) {
      Animated.timing(x, { toValue: -widthRef.current, duration: 160, useNativeDriver: false }).start(() => {
        c.onToggleWatch && c.onToggleWatch(c.item);
        Animated.timing(x, { toValue: 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
      });
      return;
    }
    spring();
  };

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) =>
        !!h.current.onToggleWatch && g.dx < -8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.3,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: () => {
        x.stopAnimation();
        h.current.onSwipeLock && h.current.onSwipeLock(true);
      },
      onPanResponderMove: (_, g) => x.setValue(Math.min(g.dx, 0)),
      onPanResponderRelease: (_, g) => {
        h.current.onSwipeLock && h.current.onSwipeLock(false);
        finish(g.dx, g.vx);
      },
      onPanResponderTerminate: () => {
        h.current.onSwipeLock && h.current.onSwipeLock(false);
        spring();
      },
    })
  ).current;

  const GAP = 6;
  const capW = x.interpolate({ inputRange: [-1000, -GAP, 0], outputRange: [1000 - GAP, 0, 0], extrapolateRight: 'clamp' });
  const capOpacity = x.interpolate({ inputRange: [-40, 0], outputRange: [1, 0], extrapolate: 'clamp' });
  const capScale = x.interpolate({ inputRange: [-SWIPE_COMMIT, -SWIPE_COMMIT + 14], outputRange: [1.15, 1], extrapolate: 'clamp' });

  return (
    <View
      onLayout={(e) => {
        widthRef.current = e.nativeEvent.layout.width;
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.swipeCap,
          { right: 0, bottom: capBottom, borderRadius: capRadius, width: capW, opacity: capOpacity, backgroundColor: mode === 'star' ? 'rgba(245,158,11,0.6)' : 'rgba(59,130,246,0.6)' },
        ]}
      >
        <Animated.View style={[styles.swipeCapInner, { transform: [{ scale: capScale }] }]}>
          <Ionicons name={mode === 'star' ? 'star-outline' : watched ? 'eye-off' : 'eye'} size={22} color="#ffffff" />
          <Text style={styles.swipeCapLabel} numberOfLines={1}>
            {tr(mode === 'star' ? 'Kicsillagozás' : watched ? 'Leállítás' : 'Figyelés')}
          </Text>
        </Animated.View>
      </Animated.View>
      <Animated.View style={{ transform: [{ translateX: x }] }} {...pan.panHandlers}>
        {children}
      </Animated.View>
    </View>
  );
});

function DevCard({ dev, rank, onPress }) {
  return (
    <Btn style={styles.feedCard} onPress={onPress ? () => onPress(dev.login) : undefined} activeOpacity={0.85}>
      <View style={styles.rowCenter}>
        <Text style={styles.devRank}>{rank}</Text>
        <GhAvatar
          uri={dev.avatar || avatarOf(dev.login)}
          login={dev.login}
          size={52}
          square={dev.type === 'Organization'}
          style={{ marginRight: 12 }}
        />
        <View style={{ flex: 1, marginRight: 8 }}>
          <Text style={styles.devName} numberOfLines={1}>{dev.login}</Text>
          <View style={[styles.rowCenter, { marginTop: 2 }]}>
            <Ionicons name="flame-outline" size={13} color={ic('flame-outline')} />
            <Text style={[styles.feedOwner, { marginLeft: 4 }]} numberOfLines={1}>{dev.top.name}</Text>
          </View>
        </View>
        <MetaItem icon="star-outline" text={fmt(dev.stars)} />
      </View>
      {!!dev.top.desc && <AText style={styles.feedDesc} numberOfLines={2}>{dev.top.desc}</AText>}
    </Btn>
  );
}

function TileImage({ uri, icon, size, contain }) {
  const [bad, setBad] = useState(false);
  useEffect(() => {
    setBad(false);
  }, [uri]);
  const box = { width: size, height: size, borderRadius: Math.round(size * 0.22) };
  if (!uri || bad) {
    return (
      <View style={[styles.tileImgWrap, box]}>
        <Ionicons name={icon} size={Math.round(size * 0.45)} color={ic(icon)} />
      </View>
    );
  }
  return (
    <View style={[styles.tileImgWrap, box, contain && styles.tileImgWrapLight]}>
      <Image
        source={{ uri }}
        style={{ width: '100%', height: '100%' }}
        resizeMode={contain ? 'contain' : 'cover'}
        onError={() => setBad(true)}
      />
    </View>
  );
}

const REL_SOURCE = { frequent: 'Gyakran nézett', watching: 'Figyelt', starred: 'Csillagozott' };
const REL_MAX_AGE = 120 * 86400000;
const REL_REPO_CAP = 120;

function releaseExcerpt(md) {
  if (!md) return '';
  let t = String(md)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '• ')
    .replace(/[*_`>~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (t.length > 200) t = t.slice(0, 200).replace(/\s+\S*$/, '') + '…';
  return t;
}

function releaseImage(md) {
  if (!md) return '';
  const text = String(md);
  const re = /!\[[^\]]*\]\((https?:\/\/[^)\s]+)[^)]*\)|<img[^>]+src=["'](https?:\/\/[^"']+)["']/gi;
  let m;
  while ((m = re.exec(text))) {
    const u = m[1] || m[2];
    if (u && !/\.svg(\?|#|$)|shields\.io|badgen\.net|badge/i.test(u)) return u;
  }
  return '';
}

async function fetchReleaseFeed(token, starredNames) {
  const src = new Map();
  (await frequentRepos()).forEach((k) => src.set(k, 'frequent'));
  try {
    const watched = await ghGetAll('/user/subscriptions', token, 2);
    watched.forEach((r) => {
      if (r && r.full_name && !src.has(r.full_name)) src.set(r.full_name, 'watching');
    });
  } catch (e) {
    if (e && e.status === 401) throw e;
  }
  (starredNames || []).forEach((k) => {
    if (!src.has(k)) src.set(k, 'starred');
  });
  const keys = Array.from(src.keys()).slice(0, REL_REPO_CAP);
  if (!keys.length) return [];

  const chunks = [];
  for (let i = 0; i < keys.length; i += 25) chunks.push(keys.slice(i, i + 25));
  const out = [];
  let okChunks = 0;
  let lastErr = null;
  await Promise.all(
    chunks.map(async (batch) => {
      const query =
        'query{' +
        batch
          .map((k, i) => {
            const j = k.indexOf('/');
            return (
              `r${i}:repository(owner:${JSON.stringify(k.slice(0, j))},name:${JSON.stringify(k.slice(j + 1))}){` +
              'nameWithOwner owner{login avatarUrl} ' +
              'releases(first:2,orderBy:{field:CREATED_AT,direction:DESC}){nodes{name tagName description publishedAt createdAt isPrerelease isDraft url}}}'
            );
          })
          .join(' ') +
        '}';
      try {
        const res = await fetch('https://api.github.com/graphql', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ query }),
        });
        if (!res.ok) {
          const e = new Error(String(res.status));
          e.status = res.status;
          throw e;
        }
        const d = await res.json();
        const data = d && d.data;
        if (!data) throw new Error('graphql');
        okChunks += 1;
        batch.forEach((k, i) => {
          const r = data[`r${i}`];
          if (!r || !r.releases) return;
          (r.releases.nodes || []).forEach((n) => {
            if (!n || n.isDraft) return;
            const at = n.publishedAt || n.createdAt;
            const t = at ? new Date(at).getTime() : NaN;
            if (isNaN(t) || Date.now() - t > REL_MAX_AGE) return;
            const tag = n.tagName || '';
            const title = n.name && n.name !== tag ? n.name : '';
            out.push({
              id: n.url || `${r.nameWithOwner}#${tag}`,
              actor: r.owner.login,
              avatar: r.owner.avatarUrl,
              repo: r.nameWithOwner,
              tag,
              title,
              body: String(n.description || '').slice(0, 20000),
              image: releaseImage(n.description),
              at,
              t,
              pre: !!n.isPrerelease,
              source: src.get(k),
            });
          });
        });
      } catch (e) {
        lastErr = e;
      }
    })
  );
  if (okChunks === 0 && lastErr) throw lastErr;
  out.sort((x, y) => y.t - x.t);
  return out.slice(0, 40);
}

function ActivityRow({ ev, onPress, onActor, token }) {
  const [open, setOpen] = useState(false);
  const [imgBad, setImgBad] = useState(false);
  const slash = ev.repo.indexOf('/');
  const owner = ev.repo.slice(0, slash);
  const name = ev.repo.slice(slash + 1);
  const repoBanner = useRepoBanner(token, owner, name);
  const img = repoBanner || ev.image || '';
  const ctx = useMemo(
    () => ({
      owner,
      name,
      token,
      dir: '',
      onLink: (h) => {
        const u = String(h || '').trim();
        if (/^(https?:|mailto:)/i.test(u)) openExternal(u);
      },
    }),
    [owner, name, token]
  );
  const hasBody = !!(ev.body && ev.body.trim());
  const toggle = () => {
    try {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    } catch (e) {}
    setOpen((o) => !o);
  };
  const avatar = <GhAvatar uri={ev.avatar || avatarOf(ev.actor)} login={ev.actor} size={38} />;
  const src = REL_SOURCE[ev.source] ? tr(REL_SOURCE[ev.source]) : '';
  return (
    <Btn style={styles.actCard} onPress={() => onPress(ev)} activeOpacity={0.85}>
      {!!ev.demoArt && <DemoBanner owner={owner} name={name} />}
      {!ev.demoArt && !!img && !imgBad && (
        <Image source={{ uri: img }} style={styles.actBanner} resizeMode="cover" onError={() => setImgBad(true)} />
      )}
      <View style={styles.rowCenter}>
        {onActor ? <Btn onPress={() => onActor(ev.actor)}>{avatar}</Btn> : avatar}
        <View style={styles.actHead}>
          <Text style={styles.actRepoLine} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            <Text style={styles.ghTitleOwner}>{`${owner} / `}</Text>
            {name}
          </Text>
          <Text style={styles.actSub} numberOfLines={1}>
            {[tr(agoStr(ev.at)), src].filter(Boolean).join('  ·  ')}
          </Text>
        </View>
        <View style={[styles.actTag, !!ev.pre && { borderColor: '#ffb74d' }]}>
          <Text style={[styles.actTagText, !!ev.pre && { color: '#ffb74d' }]} numberOfLines={1}>{ev.tag}</Text>
        </View>
      </View>
      {(!!ev.title || !!ev.pre) && (
        <View style={styles.actTitleRow}>
          {!!ev.title && <Text style={styles.actRelTitle} numberOfLines={2}>{ev.title}</Text>}
          {!!ev.pre && (
            <View style={styles.tinyPill}>
              <Text style={[styles.tinyPillText, { color: '#ffb74d' }]}>{tr('Előzetes')}</Text>
            </View>
          )}
        </View>
      )}
      {hasBody && (
        <Btn style={styles.actToggle} onPress={toggle} activeOpacity={0.7}>
          <Text style={styles.actToggleText}>{open ? T2('Változások elrejtése', 'Hide changes') : T2('Változások', 'Changes')}</Text>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={C.muted} />
        </Btn>
      )}
      {hasBody && open && (
        <View style={styles.actNotes}>
          <MiniMd text={ev.body} ctx={ctx} />
        </View>
      )}
    </Btn>
  );
}

function ExploreTile({ icon, title, desc, image, contain, onPress }) {
  return (
    <Btn style={styles.feedCard} onPress={onPress} activeOpacity={0.85}>
      <View style={styles.rowCenter}>
        <View style={{ marginRight: 12 }}>
          <TileImage uri={image} icon={icon} size={52} contain={contain} />
        </View>
        <View style={{ flex: 1, marginRight: 8 }}>
          <Text style={styles.devName} numberOfLines={2}>{tr(title)}</Text>
          {!!desc && <AText style={styles.tileDesc} numberOfLines={2}>{desc}</AText>}
        </View>
        <Ionicons name="chevron-forward" size={16} color={ic('chevron-forward')} />
      </View>
    </Btn>
  );
}

function useSheetDrag(onClose, visible = true) {
  const y = useRef(new Animated.Value(0)).current;
  const cb = useRef(onClose);
  cb.current = onClose;
  const H = Dimensions.get('window').height;
  useEffect(() => {
    if (visible) y.setValue(0);
  }, [visible, y]);
  const back = () => moveTo(y, { toValue: 0, stiffness: 300, damping: 26, mass: 0.8, useNativeDriver: true }).start();
  const mk = (grabNow) =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => !!grabNow,
      onMoveShouldSetPanResponder: (_, g) => (grabNow ? g.dy !== 0 : g.dy > 6 && g.dy > Math.abs(g.dx) * 1.2),
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => y.setValue(g.dy > 0 ? g.dy : g.dy * 0.15),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 120 || g.vy > 0.8) {
          Animated.timing(y, { toValue: H, duration: 190, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() => {
            cb.current && cb.current();
            setTimeout(() => y.setValue(0), 450);
          });
        } else {
          back();
        }
      },
      onPanResponderTerminate: back,
    });
  const pan = useRef(mk(false)).current;
  const grab = useRef(mk(true)).current;
  const dim = y.interpolate({ inputRange: [0, H * 0.6], outputRange: [1, 0.35], extrapolate: 'clamp' });
  return { y, pan, grab, dim };
}

function SheetGrab({ drag }) {
  return (
    <View {...drag.grab.panHandlers} style={{ alignSelf: 'stretch', alignItems: 'center', paddingTop: 14, paddingBottom: 14, marginTop: -14, marginBottom: 2 }}>
      <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: C.grayHi }} />
    </View>
  );
}

function FilterSheet({ visible, onClose, range, lang, onRange, onLang, onReset }) {
  const wrap = (options, value, onChange) => (
    <View style={styles.filterWrap}>
      {options.map((o) => {
        const on = value === o.key;
        return (
          <Btn key={o.key} style={[styles.chip, styles.chipSm, on && styles.chipOn]} onPress={() => onChange(o.key)} activeOpacity={0.8}>
            <Text numberOfLines={1} style={[styles.chipText, styles.chipTextSm, on && styles.chipTextOn]}>{tr(o.label)}</Text>
          </Btn>
        );
      })}
    </View>
  );
  const isDefault = range === 'week' && lang === 'all';
  const drag = useSheetDrag(onClose, visible);
  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1 }}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.7)', opacity: drag.dim }]} />
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <Animated.View style={[styles.sheet, { transform: [{ translateY: drag.y }] }]} {...drag.pan.panHandlers}>
          <SheetGrab drag={drag} />
          <View style={styles.rowCenter}>
            <Text style={[styles.sheetTitle, { flex: 1, marginTop: 0 }]}>{tr('Szűrők')}</Text>
            {!isDefault && (
              <Btn onPress={onReset} activeOpacity={0.7}>
                <Text style={styles.filterReset}>{tr('Alaphelyzet')}</Text>
              </Btn>
            )}
          </View>
          <Text style={styles.filterLabel}>{tr('Időszak')}</Text>
          {wrap(EXPLORE_RANGES, range, onRange)}
          <Text style={styles.filterLabel}>{tr('Nyelv')}</Text>
          {wrap(EXPLORE_LANGS, lang, onLang)}
          <Btn style={styles.primaryBtn} onPress={onClose}>
            <Text style={styles.primaryBtnText}>{tr('Kész')}</Text>
          </Btn>
        </Animated.View>
      </View>
    </Modal>
  );
}

function ExploreScreen({ token, login, starredSet, watchedSet, onToggleStar, onToggleWatch, onOpen }) {
  const hdrInset = React.useContext(HeaderInsetContext);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('activity');
  const [range, setRange] = useState('week');
  const [lang, setLang] = useState('all');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [delta, setDelta] = useState({});
  const [events, setEvents] = useState([]);
  const [evLoading, setEvLoading] = useState(false);
  const [evError, setEvError] = useState('');
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [searchErr, setSearchErr] = useState('');
  const [ownerView, setOwnerView] = useState(null);
  const sseq = useRef(0);
  const lseq = useRef(0);
  const aseq = useRef(0);
  const searchOn = query.trim().length > 0;
  const [filterOpen, setFilterOpen] = useState(false);
  const showFilterBtn = !searchOn && filter === 'trending';
  const filtersActive = range !== 'week' || lang !== 'all';
  const filterAnim = useRef(new Animated.Value(showFilterBtn ? 1 : 0)).current;
  useEffect(() => {
    moveTo(filterAnim, { toValue: showFilterBtn ? 1 : 0, stiffness: 210, damping: 22, mass: 0.9, useNativeDriver: false }).start();
  }, [showFilterBtn, filterAnim]);

  const pageX = useRef(new Animated.Value(0)).current;
  const posRef = useRef(0);
  const baseRef = useRef(0);
  const offRef = useRef(0);
  const lastP = useRef(0);
  const pageW = useRef(Dimensions.get('window').width);
  const [pw, setPw] = useState(Dimensions.get('window').width);
  const [paneH, setPaneH] = useState([0, 0]);
  const [swiping, setSwiping] = useState(false);
  const [moving, setMoving] = useState(false);
  const swipeCfg = useRef({});
  const chipTouch = useRef(false);
  swipeCfg.current = { active: !searchOn, leftFree: !searchOn && filter === 'trending' };

  useEffect(() => {
    const id = pageX.addListener(({ value }) => {
      posRef.current = value;
    });
    return () => pageX.removeListener(id);
  }, [pageX]);

  const segCtl = useRef({});
  const segInit = useRef(() => posRef.current).current;
  const settle = useRef((t) => {
    segCtl.current.goTo && segCtl.current.goTo(t);
    setMoving(true);
    Animated.timing(pageX, {
      toValue: t,
      duration: 230,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        setFilter(EXPLORE_VIEWS[t].key);
        setMoving(false);
      }
    });
  }).current;

  const swipePan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) =>
        swipeCfg.current.active &&
        !chipTouch.current &&
        !((swipeCfg.current.leftFree || posRef.current > 0.98) && g.dx < 0) &&
        Math.abs(g.dx) > 12 &&
        Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: (_, g) => {
        pageX.stopAnimation();
        baseRef.current = posRef.current;
        offRef.current = g.dx;
        lastP.current = posRef.current;
        setSwiping(true);
        setMoving(true);
      },
      onPanResponderMove: (_, g) => {
        const max = EXPLORE_VIEWS.length - 1;
        let p = baseRef.current - (g.dx - offRef.current) / pageW.current;
        if (p < 0) p *= 0.25;
        else if (p > max) p = max + (p - max) * 0.25;
        lastP.current = p;
        pageX.setValue(p);
        segCtl.current.follow && segCtl.current.follow(p);
      },
      onPanResponderRelease: (_, g) => {
        setSwiping(false);
        const max = EXPLORE_VIEWS.length - 1;
        const p = baseRef.current - (g.dx - offRef.current) / pageW.current;
        const t = Math.max(0, Math.min(max, Math.round(p - (g.vx * 150) / pageW.current)));
        settle(t);
      },
      onPanResponderTerminate: () => {
        setSwiping(false);
        const max = EXPLORE_VIEWS.length - 1;
        settle(Math.max(0, Math.min(max, Math.round(lastP.current))));
      },
    })
  ).current;

  useEffect(() => {
    const q = query.trim();
    const id = ++sseq.current;
    if (!q) {
      setResults(null);
      setSearching(false);
      setSearchErr('');
      return undefined;
    }
    setSearching(true);
    setSearchErr('');
    const t = setTimeout(async () => {
      try {
        const list = await searchRepos(token, q);
        if (sseq.current !== id) return;
        setResults(list);
      } catch (e) {
        if (sseq.current !== id) return;
        setResults([]);
        setSearchErr(errText(e));
      } finally {
        if (sseq.current === id) setSearching(false);
      }
    }, 450);
    return () => clearTimeout(t);
  }, [query, token]);

  const load = useCallback(async () => {
    const id = ++lseq.current;
    setLoading(true);
    setError('');
    try {
      const list = await fetchTrending(token, range, lang === 'all' ? undefined : lang);
      if (lseq.current !== id) return;
      setItems(list);
      setDelta({});
    } catch (e) {
      if (lseq.current !== id) return;
      setError(errText(e));
    } finally {
      if (lseq.current === id) setLoading(false);
    }
  }, [token, range, lang]);

  useEffect(() => {
    load();
  }, [load]);

  const starredRef = useRef(starredSet);
  starredRef.current = starredSet;
  const hasStarred = !!starredSet && starredSet.size > 0;
  const loadActivity = useCallback(async () => {
    if (!token) {
      setEvents(demoXActivity());
      setEvError('');
      return;
    }
    const id = ++aseq.current;
    setEvLoading(true);
    setEvError('');
    try {
      const list = await fetchReleaseFeed(token, Array.from(starredRef.current || []));
      if (aseq.current !== id) return;
      setEvents(list);
    } catch (e) {
      if (aseq.current !== id) return;
      setEvError(errText(e));
    } finally {
      if (aseq.current === id) setEvLoading(false);
    }
  }, [token, hasStarred]);

  useEffect(() => {
    loadActivity();
  }, [loadActivity]);

  const refresh = () => {
    if (filter === 'activity') loadActivity();
    else load();
  };

  const pickRange = (k) => {
    setItems([]);
    setRange(k);
  };
  const pickLang = (k) => {
    setItems([]);
    setLang(k);
  };

  const toggleStar = (item) => {
    const was = starredSet.has(`${item.owner}/${item.name}`);
    onToggleStar(item);
    setDelta((d) => ({ ...d, [item.id]: (d[item.id] || 0) + (was ? -1 : 1) }));
  };

  const openRepo = (f) =>
    onOpen({
      icon: 'book-outline',
      overline: f.owner,
      title: f.name,
      body: tr(f.desc),
      meta: `${f.lang}  ·  ${fmt(f.stars + (delta[f.id] || 0))} ${tr('csillag')}  ·  ${tr(f.trend)}`,
      url: f.url || `https://github.com/${f.owner}/${f.name}`,
      repo: { owner: f.owner, name: f.name, desc: f.desc, lang: f.lang, stars: f.stars + (delta[f.id] || 0), forks: f.forks, isPrivate: false, url: f.url, relTag: f.relTag },
    });

  const fresh = useRef({});
  fresh.current = { toggleStar, openRepo };
  const stableToggle = useRef((it) => fresh.current.toggleStar(it)).current;
  const stableOpen = useRef((it) => fresh.current.openRepo(it)).current;
  const renderRepo = (f) => (
    <FeedCard
      key={f.id}
      item={f}
      starred={starredSet.has(`${f.owner}/${f.name}`)}
      delta={delta[f.id]}
      onToggleStar={stableToggle}
      onOwner={setOwnerView}
      onPress={stableOpen}
      token={token}
    />
  );

  const renderTrending = (f) => {
    const isWatched = !!(watchedSet && watchedSet.has(`${f.owner}/${f.name}`));
    return (
      <WatchSwipe key={f.id} item={f} watched={isWatched} onToggleWatch={onToggleWatch} onSwipeLock={setSwiping}>
        <FeedCard
          item={f}
          starred={starredSet.has(`${f.owner}/${f.name}`)}
          watched={isWatched}
          delta={delta[f.id]}
          onToggleStar={stableToggle}
          onOwner={setOwnerView}
          onPress={stableOpen}
          token={token}
        />
      </WatchSwipe>
    );
  };

  const openEvent = async (ev) => {
    const [owner, name] = ev.repo.split('/');
    try {
      const r = await ghGet(`/repos/${ev.repo}`, token);
      openRepo({ ...repoToFeed(r), trend: fmtDate(r.pushed_at || r.updated_at) || 'GitHub', relTag: ev.tag });
    } catch (e) {
      openRepo({ id: ev.repo, owner, name, desc: '', lang: '–', stars: 0, forks: 0, trend: 'GitHub', relTag: ev.tag });
    }
  };

  const listFor = (v) => {
    if (v === 'activity') {
      if (evLoading && events.length === 0) return <ActivityIndicator color={C.muted} style={{ marginVertical: 28 }} />;
      if (evError) return <EmptyText>{evError}</EmptyText>;
      if (events.length === 0) return <EmptyText>Még nincs friss kiadás. Csillagozz vagy figyelj repókat, és itt jelennek meg az új kiadásaik.</EmptyText>;
      return events.map((ev) => <ActivityRow key={ev.id} ev={ev} onPress={openEvent} onActor={setOwnerView} token={token} />);
    }
    if (loading && items.length === 0) return <ActivityIndicator color={C.muted} style={{ marginVertical: 28 }} />;
    if (items.length === 0 && !error) return <EmptyText>Nincs találat.</EmptyText>;
    return items.map(renderTrending);
  };

  let body;
  if (searchOn) {
    const list = results || [];
    body = (
      <>
        <Text style={styles.feedSearchNote}>{tr('Keresés a GitHub összes repója között')}</Text>
        <View style={styles.listPad}>
          {!!searchErr && <EmptyText>{searchErr}</EmptyText>}
          {searching && list.length > 0 && <ActivityIndicator color={C.muted} style={{ marginBottom: 12 }} />}
          {searching && list.length === 0 ? (
            <ActivityIndicator color={C.muted} style={{ marginVertical: 28 }} />
          ) : list.length === 0 && !searchErr ? (
            <EmptyText>Nincs találat.</EmptyText>
          ) : (
            list.map(renderRepo)
          )}
        </View>
      </>
    );
  } else {
    body = (
      <>
        <SegmentedPill options={EXPLORE_VIEWS} onChange={settle} ctl={segCtl} getInit={segInit} />
        <View
          style={{ overflow: 'hidden', minHeight: 420, height: (moving ? Math.max(paneH[0], paneH[1]) : paneH[filter === 'trending' ? 1 : 0]) || undefined }}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (w > 0 && w !== pageW.current) {
              pageW.current = w;
              setPw(w);
            }
          }}
          onTouchEnd={() => (chipTouch.current = false)}
          onTouchCancel={() => (chipTouch.current = false)}
          {...swipePan.panHandlers}
        >
          <Animated.View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-start',
              width: pw * EXPLORE_VIEWS.length,
              transform: [{ translateX: pageX.interpolate({ inputRange: [0, 1], outputRange: [0, -pw] }) }],
            }}
          >
            {EXPLORE_VIEWS.map((v, i) => (
              <View
                key={v.key}
                style={{ width: pw, minHeight: 420 }}
                onLayout={(e) => {
                  const h = e.nativeEvent.layout.height;
                  setPaneH((cur) => {
                    if (cur[i] === h) return cur;
                    const nx = cur.slice();
                    nx[i] = h;
                    return nx;
                  });
                }}
              >
                <View style={[styles.listPad, { paddingTop: 8 }]}>
                  {!!error && v.key === 'trending' && <EmptyText>{error}</EmptyText>}
                  {listFor(v.key)}
                </View>
              </View>
            ))}
          </Animated.View>
        </View>
      </>
    );
  }

  return (
    <View style={styles.flex}>
      <PullScroll
        scrollEnabled={!swiping}
        contentContainerStyle={{ paddingBottom: 120 + BOTTOM_EXTRA }}
        topInset={hdrInset}
        refreshing={filter === 'activity' ? evLoading : loading}
        onRefresh={refresh}
      >
        <View style={styles.searchRow}>
          <SearchBar
            style={{ flex: 1, marginHorizontal: 0, marginTop: 0 }}
            value={query}
            onChange={setQuery}
            placeholder="Keresés az összes repó között"
          />
          <Animated.View
            pointerEvents={showFilterBtn ? 'auto' : 'none'}
            style={[
              styles.filterSlot,
              {
                width: filterAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 54], extrapolate: 'clamp' }),
                marginLeft: filterAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 6], extrapolate: 'clamp' }),
                opacity: filterAnim.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0.5, 1], extrapolate: 'clamp' }),
              },
            ]}
          >
            <Animated.View
              style={{
                transform: [
                  { translateX: filterAnim.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) },
                  { scale: filterAnim.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
                ],
              }}
            >
              <Btn style={styles.filterBtn} onPress={() => setFilterOpen(true)} activeOpacity={0.8}>
                <Ionicons name="options-outline" size={20} color={ic('options-outline')} />
                {filtersActive && <View style={styles.filterDot} />}
              </Btn>
            </Animated.View>
          </Animated.View>
        </View>
        {body}
      </PullScroll>
      <FilterSheet
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        range={range}
        lang={lang}
        onRange={pickRange}
        onLang={pickLang}
        onReset={() => {
          pickRange('week');
          pickLang('all');
        }}
      />
      {!!ownerView && (
        <OwnerScreen
          login={ownerView}
          token={token}
          starredSet={starredSet}
          onToggleStar={onToggleStar}
          onClose={() => setOwnerView(null)}
        />
      )}
    </View>
  );
}

let ALERT_HOST = null;
function appAlert(title, message, buttons) {
  const btns = buttons && buttons.length ? buttons : [{ text: 'OK' }];
  if (ALERT_HOST) ALERT_HOST(title, message, btns);
  else Alert.alert(title, message, btns);
}

function AppAlertHost() {
  const [cfg, setCfg] = useState(null);
  const queue = useRef([]);
  const openRef = useRef(false);
  useEffect(() => {
    ALERT_HOST = (title, message, buttons) => {
      if (openRef.current) {
        queue.current.push({ title, message, buttons });
        return;
      }
      openRef.current = true;
      setCfg({ title, message, buttons });
    };
    return () => {
      ALERT_HOST = null;
    };
  }, []);
  const close = (btn) => {
    setCfg(null);
    setTimeout(() => {
      openRef.current = false;
      if (btn && btn.onPress) btn.onPress();
      const next = queue.current.shift();
      if (next) {
        openRef.current = true;
        setCfg(next);
      }
    }, 280);
  };
  const buttons = cfg ? cfg.buttons : [];
  const cancelBtn = buttons.find((b) => b.style === 'cancel');
  const row = buttons.length === 2;
  return (
    <Modal visible={!!cfg} transparent animationType="fade" statusBarTranslucent onRequestClose={() => cfg && close(cancelBtn)}>
      <View style={styles.alertBack}>
        <View style={styles.alertCard}>
          {!!cfg && !!cfg.title && <Text style={styles.alertTitle}>{cfg.title}</Text>}
          {!!cfg && !!cfg.message && <Text style={styles.alertBody}>{cfg.message}</Text>}
          <View style={[styles.alertBtns, row && { flexDirection: 'row' }]}>
            {buttons.map((b, i) => {
              const cancel = b.style === 'cancel';
              const destructive = b.style === 'destructive';
              return (
                <Btn
                  key={i}
                  style={[
                    styles.alertBtn,
                    row && { flex: 1 },
                    { backgroundColor: destructive ? '#da3633' : cancel ? C.gray : C.btn },
                    !cancel && !destructive && GLASS,
                  ]}
                  onPress={() => close(b)}
                >
                  <Text style={[styles.alertBtnText, destructive && { color: '#fff' }]}>{b.text}</Text>
                </Btn>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const ACCOUNT_MENU = [
  { key: 'starred', label: 'Csillagozott repók', icon: 'star-outline' },
  { key: 'orgs', label: 'Szervezetek', icon: 'business-outline' },
  { key: 'gists', label: 'Gist-ek', icon: 'code-slash-outline' },
  { key: 'board', label: 'Üzenőfal', icon: 'megaphone-outline' },
  { key: 'settings', label: 'Beállítások', icon: 'settings-outline' },
  { key: 'about', label: 'Névjegy', icon: 'information-circle-outline' },
  { key: 'update', label: 'Frissítés', icon: 'cloud-download-outline' },
  { key: 'logout', label: 'Kilépés', icon: 'log-out-outline' },
];

function ProfileModal({ visible, onClose, onLogout, onMenu, user, updateAvail, boardNew, children }) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.profileWrap}>
        <View style={styles.profileTop}>
          <RoundBtn icon="close" onPress={onClose} />
        </View>

        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
          <View style={styles.profileHead}>
            <View style={styles.bigAvatar}>
              {user.avatar ? (
                <Image source={{ uri: user.avatar }} style={styles.bigAvatarImg} />
              ) : (
                <Text style={styles.bigAvatarText}>{user.name[0].toUpperCase()}</Text>
              )}
            </View>
            <Text style={styles.profileName}>{user.name}</Text>
            <Text style={styles.profileLogin}>@{user.login}</Text>
          </View>

          <View style={styles.statBoxes}>
            {[
              { n: String(user.repos), l: 'Repó' },
              { n: String(user.followers), l: 'Követő' },
              { n: String(user.following), l: 'Követett' },
            ].map((s) => (
              <View key={s.l} style={styles.statBox}>
                <Text style={styles.statNum}>{s.n}</Text>
                <Text style={styles.statLabel}>{tr(s.l)}</Text>
              </View>
            ))}
          </View>

          <View style={styles.menuGroup}>
            {ACCOUNT_MENU.map((m, i) => (
              <View key={m.key}>
                {i > 0 && <View style={styles.setSep} />}
                <Btn
                  style={styles.menuRow}
                  activeOpacity={0.6}
                  onPress={() => {
                    if (m.key === 'logout') {
                      appAlert(tr('Kilépsz?'), tr('Újra be kell majd jelentkezned a GitHub-fiókoddal.'), [
                        { text: tr('Mégse'), style: 'cancel' },
                        {
                          text: tr('Kilépés'),
                          style: 'destructive',
                          onPress: () => {
                            onClose();
                            onLogout();
                          },
                        },
                      ]);
                    } else {
                      onMenu(m.key);
                    }
                  }}
                >
                  <Ionicons name={m.icon} size={20} color={ic(m.icon)} />
                  <Text style={styles.menuLabel}>{tr(m.label)}</Text>
                  {m.key === 'update' && !!updateAvail && <View style={styles.menuDot} />}
                  {m.key === 'board' && !!boardNew && <View style={styles.menuDot} />}
                  <Ionicons name="chevron-forward" size={18} color={C.muted} />
                </Btn>
              </View>
            ))}
          </View>
        </ScrollView>
        {children}
      </View>
    </Modal>
  );
}

const GH_API = 'https://api.github.com';
const MONO = Platform.OS === 'ios' ? 'Menlo' : 'monospace';
const FILE_MAX_BYTES = 200000;
const FILE_MAX_CHARS = 60000;
const MD_MAX_LINES = 2500;
const FILES_PREVIEW = 5;
const IMG_EXT = /\.(png|jpe?g|gif|webp|bmp|ico|avif)$/i;
const MD_EXT = /\.(md|markdown|mdx)$/i;
const MIME = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif',
  webp: 'image/webp', bmp: 'image/bmp', ico: 'image/x-icon', avif: 'image/avif',
};
const HU_MONTHS = ['jan.', 'febr.', 'márc.', 'ápr.', 'máj.', 'jún.', 'júl.', 'aug.', 'szept.', 'okt.', 'nov.', 'dec.'];
const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];


const DEMO_WRITE_REPO = 'octogit-demo/demo-wallet';
const isDemoRepo = (owner, name) => `${owner}/${name}`.toLowerCase() === DEMO_WRITE_REPO;
const demoErr = (status) => {
  const e = new Error(String(status));
  e.status = status;
  e.detail = '';
  return e;
};
const demoSleep = (ms) => new Promise((r) => setTimeout(r, ms));
function fromBase64(b64) {
  const clean = String(b64 || '').replace(/[^A-Za-z0-9+/]/g, '');
  const bytes = [];
  for (let i = 0; i < clean.length; i += 4) {
    const n = [0, 1, 2, 3].map((k) => (i + k < clean.length ? B64.indexOf(clean[i + k]) : -1));
    bytes.push((n[0] << 2) | (n[1] >> 4));
    if (n[2] >= 0) bytes.push(((n[1] & 15) << 4) | (n[2] >> 2));
    if (n[3] >= 0) bytes.push(((n[2] & 3) << 6) | n[3]);
  }
  let out = '';
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i++];
    if (b < 0x80) out += String.fromCharCode(b);
    else if (b < 0xe0) out += String.fromCharCode(((b & 31) << 6) | (bytes[i++] & 63));
    else if (b < 0xf0) out += String.fromCharCode(((b & 15) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63));
    else {
      const cp = ((b & 7) << 18) | ((bytes[i++] & 63) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63);
      out += String.fromCodePoint(cp);
    }
  }
  return out;
}
const DEMO_README = '# demo-wallet\n\nDemó repó: itt van írási jogod. Próbáld ki az új kiadás létrehozását, és csatolj hozzá fájlokat vagy képeket.\n';
const DEMO_DB = { seq: 5000, files: null, releases: [] };
const demoClone = (o) => JSON.parse(JSON.stringify(o));
const demoNow = () => new Date().toISOString();

const DEMO_X_EXTRA = [
  { id: 'f10', owner: 'lumen', name: 'lumen-ui', desc: 'Letisztult UI-komponensek React Native-hez, sötét témával.', lang: 'TypeScript', stars: 4300, forks: 240, topics: ['react-native', 'ui', 'design-system'] },
  { id: 'f11', owner: 'ritmus', name: 'ritmus-cli', desc: 'Parancssori időkövető, amely egyetlen fájlban tárolja az adatokat.', lang: 'Go', stars: 1750, forks: 85, topics: ['cli', 'productivity'] },
  { id: 'f12', owner: 'kodex', name: 'kodex-lsp', desc: 'Gyors nyelvi szerver kisebb projektekhez.', lang: 'Rust', stars: 6100, forks: 330, topics: ['lsp', 'editor'] },
  { id: 'f13', owner: 'hullam', name: 'hullam-audio', desc: 'Hangfeldolgozó könyvtár mobil appokhoz.', lang: 'C++', stars: 2200, forks: 140, topics: ['audio', 'mobile'] },
  { id: 'f14', owner: 'tavasz', name: 'tavasz-forms', desc: 'Űrlapkezelő könyvtár validációval, függőségek nélkül.', lang: 'JavaScript', stars: 880, forks: 41, topics: ['forms', 'validation'] },
];
const DEMO_X_AGE = { f1: 3, f2: 6, f3: 0.5, f4: 5, f5: 20, f6: 2, f7: 10, f8: 0.4, f9: 25, f10: 0.8, f11: 9, f12: 18, f13: 4, f14: 28 };
const DEMO_X_ORGS = new Set(['tessera', 'orbit', 'hivatal-hu', 'mira']);
const DEMO_X_REPOS = FEED.concat(DEMO_X_EXTRA).map((f, i) => ({
  ...f,
  idx: i,
  age: DEMO_X_AGE[f.id] != null ? DEMO_X_AGE[f.id] : 15,
  org: DEMO_X_ORGS.has(f.owner),
}));
const DEMO_X_TAIL = [
  'Egyszerű telepítés, részletes dokumentáció és aktív, segítőkész közösség.',
  'Példaprojektekkel és lépésenkénti útmutatóval érkezik, így percek alatt kipróbálható.',
  'Kicsi, gyors és könnyen bővíthető, a hibákat és az ötleteket szívesen fogadják.',
  'Rendszeres kiadásokkal, teljes tesztlefedettséggel és magyar nyelvű leírással.',
];
const demoXIso = (hoursAgo) => new Date(Date.now() - hoursAgo * 3600000).toISOString();
const demoXApiRepo = (r) => ({
  id: 7000 + r.idx,
  name: r.name,
  full_name: `${r.owner}/${r.name}`,
  owner: { login: r.owner, type: r.org ? 'Organization' : 'User', avatar_url: `demo:${r.owner}` },
  description: `${r.desc} ${DEMO_X_TAIL[r.idx % DEMO_X_TAIL.length]}`,
  _demo: true,
  language: r.lang,
  stargazers_count: r.stars,
  forks_count: r.forks,
  topics: r.topics || [],
  html_url: `https://github.com/${r.owner}/${r.name}`,
  private: false,
  default_branch: 'main',
  has_issues: true,
  pushed_at: demoXIso((r.idx + 1) * 5),
  updated_at: demoXIso((r.idx + 1) * 5),
  permissions: { pull: true },
});
const demoXFiles = (r) => {
  const ext = { TypeScript: 'ts', JavaScript: 'js', Python: 'py', Rust: 'rs', Kotlin: 'kt', Go: 'go', 'C++': 'cpp' }[r.lang] || 'txt';
  return [
    { path: 'README.md', text: `# ${r.name}\n\n${r.desc}\n\n## Használat\n\nEz egy kamu demó repó a teszt módhoz.\n\n- Témák: ${(r.topics || []).join(', ')}\n- Nyelv: ${r.lang}\n` },
    { path: 'LICENSE', text: 'MIT License\n\nDemó tartalom.\n' },
    { path: `src/index.${ext}`, text: `// ${r.name}\n// Demó forrásfájl\n` },
    { path: `src/util.${ext}`, text: '// segédfüggvények\n' },
  ];
};
const demoXReleases = (r) => {
  const base = 9000 + r.idx * 10;
  const full = `${r.owner}/${r.name}`;
  const mk = (k, tag, name, body, hoursAgo, pre) => {
    const at = demoXIso(hoursAgo);
    return {
      id: base + k, tag_name: tag, name, body, draft: false, prerelease: !!pre, target_commitish: 'main',
      created_at: at, published_at: at, assets: [], author: { login: r.owner, avatar_url: null },
      html_url: `https://github.com/${full}/releases/tag/${tag}`,
      tarball_url: `https://api.github.com/repos/${full}/tarball/${tag}`,
      zipball_url: `https://api.github.com/repos/${full}/zipball/${tag}`,
    };
  };
  return [
    mk(1, 'v1.2.0', `${r.name} 1.2`, `## Újdonságok\n* Gyorsabb indulás és kisebb memóriahasználat\n* Új beállítások a ${r.name} működéséhez\n* Számos hibajavítás és teljesen megújított dokumentáció`, (r.idx + 1) * 7, r.idx % 5 === 3),
    mk(2, 'v1.1.0', `${r.name} 1.1`, '## Változások\n* Kisebb javítások és stabilitási fejlesztések\n* Frissített függőségek, új példák', 24 * 18 + r.idx, false),
  ];
};
function demoXActivity() {
  const src = ['frequent', 'watching', 'starred'];
  return DEMO_X_REPOS.filter((r) => r.age <= 25)
    .slice(0, 8)
    .map((r, i) => {
      const rel = demoXReleases(r)[0];
      return {
        id: `${r.owner}/${r.name}#${rel.tag_name}`,
        actor: r.owner,
        avatar: `demo:${r.owner}`,
        repo: `${r.owner}/${r.name}`,
        tag: rel.tag_name,
        title: rel.name !== rel.tag_name ? rel.name : '',
        body: rel.body || '',
        demoArt: true,
        at: rel.published_at,
        t: new Date(rel.published_at).getTime(),
        pre: !!rel.prerelease,
        source: src[i % 3],
      };
    })
    .sort((a, b) => b.t - a.t);
}
function demoExploreRoute(method, path, raw) {
  if (method !== 'GET') return undefined;
  const full = String(path);
  const qi = full.indexOf('?');
  const pathOnly = qi >= 0 ? full.slice(0, qi) : full;
  const qs = qi >= 0 ? full.slice(qi + 1) : '';
  const param = (k) => {
    const m = qs.match(new RegExp(`(?:^|&)${k}=([^&]*)`));
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
  };
  const find = (o, n) => DEMO_X_REPOS.find((r) => r.owner.toLowerCase() === String(o).toLowerCase() && r.name.toLowerCase() === String(n).toLowerCase());
  const ownedBy = (o) => DEMO_X_REPOS.filter((r) => r.owner.toLowerCase() === String(o).toLowerCase());

  if (pathOnly === '/search/repositories') {
    const q = param('q');
    let list = DEMO_X_REPOS.slice();
    const cm = q.match(/created:>(\d{4}-\d{2}-\d{2})/);
    if (cm) {
      const cut = new Date(`${cm[1]}T00:00:00`).getTime();
      list = list.filter((r) => Date.now() - r.age * 86400000 >= cut);
    }
    const lm = q.match(/language:"?([^"\s]+)"?/i);
    if (lm) list = list.filter((r) => r.lang.toLowerCase() === lm[1].toLowerCase());
    const terms = q
      .replace(/created:>\S+/g, '')
      .replace(/language:"[^"]*"|language:\S+/gi, '')
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    if (terms.length) {
      list = list.filter((r) => {
        const hay = `${r.owner}/${r.name} ${r.desc} ${(r.topics || []).join(' ')} ${r.lang}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      });
    }
    list.sort((a, b) => b.stars - a.stars);
    return { total_count: list.length, items: list.map(demoXApiRepo) };
  }
  if (pathOnly === '/search/issues') {
    const m = param('q').match(/repo:([^/\s]+)\/(\S+)/);
    const r = m && find(m[1], m[2]);
    return r ? { total_count: 2 + (r.idx % 5), items: [] } : undefined;
  }
  let m = pathOnly.match(/^\/users\/([^/]+)$/);
  if (m) {
    const owned = ownedBy(decodeURIComponent(m[1]));
    if (!owned.length) return undefined;
    const o = owned[0];
    return {
      login: o.owner, type: o.org ? 'Organization' : 'User', name: o.owner,
      bio: 'Demó fejlesztő a teszt módhoz.', company: o.org ? '' : 'Demó Kft.', location: 'Budapest', blog: '',
      public_repos: owned.length, followers: 120 + o.idx * 37, following: o.org ? 0 : 12 + o.idx,
      html_url: `https://github.com/${o.owner}`, avatar_url: '',
    };
  }
  m = pathOnly.match(/^\/(?:users|orgs)\/([^/]+)\/repos$/);
  if (m) {
    const owned = ownedBy(decodeURIComponent(m[1]));
    if (!owned.length) return undefined;
    if (Number(param('page') || 1) > 1) return [];
    return owned.slice().sort((a, b) => b.stars - a.stars).map(demoXApiRepo);
  }
  m = pathOnly.match(/^\/repos\/([^/]+)\/([^/]+)(\/[^?]*)?$/);
  if (!m) return undefined;
  const r = find(m[1], m[2]);
  if (!r) return undefined;
  const rest = m[3] || '';
  if (rest === '') return demoXApiRepo(r);
  if (rest === '/readme') return { name: 'README.md', path: 'README.md' };
  if (rest === '/releases') return demoClone(demoXReleases(r));
  if (rest === '/contributors') {
    return [r.owner, 'demo-kodolo', 'minta-bela'].map((l) => ({ login: l, avatar_url: `demo:${l}` }));
  }
  if (rest.startsWith('/contents')) {
    const p = decodeURIComponent(rest.replace(/^\/contents\/?/, ''));
    const files = demoXFiles(r);
    const f = files.find((x) => x.path === p);
    if (f) {
      if (raw) return f.text;
      const b64 = toBase64(f.text);
      return { name: f.path.split('/').pop(), path: f.path, sha: `demo-x-${r.idx}`, type: 'file', size: f.text.length, encoding: 'base64', content: b64 };
    }
    const pre = p ? `${p}/` : '';
    const seen = new Map();
    files.forEach((x) => {
      if (!x.path.startsWith(pre)) return;
      const tail = x.path.slice(pre.length);
      const i = tail.indexOf('/');
      if (i < 0) seen.set(tail, { name: tail, path: x.path, sha: `demo-x-${r.idx}`, type: 'file', size: x.text.length });
      else if (!seen.has(tail.slice(0, i))) seen.set(tail.slice(0, i), { name: tail.slice(0, i), path: pre + tail.slice(0, i), sha: 'dir', type: 'dir', size: 0 });
    });
    if (p === '' || seen.size) return Array.from(seen.values());
    throw demoErr(404);
  }
  return undefined;
}

function demoRoute(method, path, body, raw) {
  const ex = demoExploreRoute(method, path, raw);
  if (ex !== undefined) return ex;
  const m = String(path).match(/^\/repos\/([^/]+)\/([^/?]+)(\/[^?]*)?(\?.*)?$/);
  if (!m || !isDemoRepo(m[1], m[2])) return undefined;
  const owner = m[1];
  const name = m[2];
  const rest = m[3] || '';
  const full = `${owner}/${name}`;
  if (!DEMO_DB.files) DEMO_DB.files = [{ path: 'README.md', b64: toBase64(DEMO_README), sha: 'demo-sha-1' }];

  if (rest === '') {
    if (method !== 'GET') return undefined;
    return {
      id: 1, name, full_name: full, owner: { login: owner, type: 'User' }, private: false, description: 'A demo project',
      default_branch: 'main', language: 'JavaScript', stargazers_count: 3, forks_count: 0, has_issues: true,
      html_url: `https://github.com/${full}`, permissions: { admin: true, maintain: true, push: true, triage: true, pull: true },
    };
  }
  if (rest === '/readme' && method === 'GET') return { name: 'README.md', path: 'README.md' };
  if (rest.startsWith('/git/')) throw demoErr(404);

  if (rest.startsWith('/contents')) {
    const p = decodeURIComponent(rest.replace(/^\/contents\/?/, ''))
      .split('/')
      .map((x) => x)
      .join('/');
    const f = DEMO_DB.files.find((x) => x.path === p);
    if (method === 'GET') {
      if (f) {
        if (raw) return fromBase64(f.b64);
        return { name: f.path.split('/').pop(), path: f.path, sha: f.sha, type: 'file', size: Math.floor((f.b64.length * 3) / 4), encoding: 'base64', content: f.b64 };
      }
      const pre = p ? p + '/' : '';
      const seen = new Map();
      DEMO_DB.files.forEach((x) => {
        if (!x.path.startsWith(pre)) return;
        const tail = x.path.slice(pre.length);
        const i = tail.indexOf('/');
        if (i < 0) seen.set(tail, { name: tail, path: x.path, sha: x.sha, type: 'file', size: Math.floor((x.b64.length * 3) / 4) });
        else if (!seen.has(tail.slice(0, i))) seen.set(tail.slice(0, i), { name: tail.slice(0, i), path: pre + tail.slice(0, i), sha: 'dir', type: 'dir', size: 0 });
      });
      if (p === '' || seen.size) return Array.from(seen.values());
      throw demoErr(404);
    }
    if (method === 'PUT') {
      if (f && !body.sha) throw demoErr(422);
      if (f && body.sha !== f.sha) throw demoErr(409);
      const nf = { path: p, b64: body.content || '', sha: `demo-sha-${++DEMO_DB.seq}` };
      if (f) DEMO_DB.files[DEMO_DB.files.indexOf(f)] = nf;
      else DEMO_DB.files.push(nf);
      return { content: { name: p.split('/').pop(), path: p, sha: nf.sha }, commit: { sha: `demo-commit-${DEMO_DB.seq}` } };
    }
    return undefined;
  }

  if (rest === '/releases/generate-notes' && method === 'POST') {
    return { name: body.tag_name, body: `## What's Changed\n* Demó változtatások\n\n**Full Changelog**: https://github.com/${full}/commits/${body.tag_name}` };
  }
  if (rest === '/releases' && method === 'GET') {
    return demoClone(DEMO_DB.releases.slice().sort((a, b) => (a.created_at < b.created_at ? 1 : -1)));
  }
  if (rest === '/releases' && method === 'POST') {
    if (DEMO_DB.releases.some((r) => r.tag_name === body.tag_name)) throw demoErr(422);
    const id = ++DEMO_DB.seq;
    const r = {
      id, tag_name: body.tag_name, name: body.name || body.tag_name, body: body.body || '', draft: !!body.draft,
      prerelease: !!body.prerelease, target_commitish: body.target_commitish || 'main', created_at: demoNow(),
      published_at: body.draft ? null : demoNow(), assets: [], author: { login: owner, avatar_url: null },
      html_url: `https://github.com/${full}/releases/tag/${body.tag_name}`,
      tarball_url: `https://api.github.com/repos/${full}/tarball/${body.tag_name}`,
      zipball_url: `https://api.github.com/repos/${full}/zipball/${body.tag_name}`,
    };
    DEMO_DB.releases.push(r);
    return demoClone(r);
  }
  let mm = rest.match(/^\/releases\/assets\/(\d+)$/);
  if (mm && method === 'DELETE') {
    DEMO_DB.releases.forEach((r) => (r.assets = r.assets.filter((a) => String(a.id) !== mm[1])));
    return null;
  }
  mm = rest.match(/^\/releases\/(\d+)$/);
  if (mm) {
    const r = DEMO_DB.releases.find((x) => String(x.id) === mm[1]);
    if (!r) throw demoErr(404);
    if (method === 'GET') return demoClone(r);
    if (method === 'DELETE') {
      DEMO_DB.releases = DEMO_DB.releases.filter((x) => x !== r);
      return null;
    }
    if (method === 'PATCH') {
      if (body.tag_name && body.tag_name !== r.tag_name && DEMO_DB.releases.some((x) => x !== r && x.tag_name === body.tag_name)) throw demoErr(422);
      ['tag_name', 'name', 'body', 'prerelease'].forEach((k) => body[k] !== undefined && (r[k] = body[k]));
      if (body.draft !== undefined) {
        if (r.draft && body.draft === false) r.published_at = demoNow();
        r.draft = !!body.draft;
      }
      r.html_url = `https://github.com/${full}/releases/tag/${r.tag_name}`;
      return demoClone(r);
    }
  }
  return undefined;
}

async function demoUploadAsset(owner, name, relId, f, onProgress) {
  const r = DEMO_DB.releases.find((x) => x.id === relId);
  if (!r) throw demoErr(404);
  if (r.assets.some((a) => a.name === f.name)) throw demoErr(422);
  for (let i = 1; i <= 4; i++) {
    await demoSleep(120);
    onProgress && onProgress(i / 4);
  }
  const a = {
    id: ++DEMO_DB.seq, name: f.name, size: f.size || 0, content_type: f.mime || 'application/octet-stream', state: 'uploaded',
    download_count: 0, created_at: demoNow(), browser_download_url: f.uri,
  };
  r.assets.push(a);
  return demoClone(a);
}

async function ghGet(path, token, raw) {
  if (!token) {
    const d = demoRoute('GET', path, null, raw);
    if (d !== undefined) return d;
  }
  const res = await fetch(GH_API + path, {
    headers: {
      Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) {
    const e = new Error(String(res.status));
    e.status = res.status;
    throw e;
  }
  return raw ? res.text() : res.json();
}

async function tokenReallyInvalid(token) {
  if (!token) return false;
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(GH_API + '/user', {
        headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` },
      });
      if (res.ok) return false;
      if (res.status !== 401) return false;
      let msg = '';
      try {
        msg = String((await res.json()).message || '');
      } catch (e) {
        return false;
      }
      if (!/bad credentials/i.test(msg)) return false;
    } catch (e) {
      return false;
    }
    if (i < 2) await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
  }
  return true;
}

async function ghSend(method, path, token, body) {
  if (!token) {
    const d = demoRoute(method, path, body || {}, false);
    if (d !== undefined) return d;
  }
  const res = await fetch(GH_API + path, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const e = new Error(String(res.status));
    e.status = res.status;
    try {
      const j = await res.json();
      const first = j && j.errors && j.errors[0];
      e.detail = (first && (typeof first === 'string' ? first : first.message || first.code)) || (j && j.message) || '';
    } catch (x) {
      e.detail = '';
    }
    throw e;
  }
  return res.json();
}

function watchRepo(token, owner, name) {
  return ghSend('PUT', `/repos/${owner}/${name}/subscription`, token, { subscribed: true, ignored: false });
}
async function unwatchRepo(token, owner, name) {
  const res = await fetch(`${GH_API}/repos/${owner}/${name}/subscription`, {
    method: 'DELETE',
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` },
  });
  if (!res.ok && res.status !== 404) throw new Error(String(res.status));
}

const UPLOAD_FILE_MAX = 25 * 1024 * 1024;
const UPLOAD_FILES_MAX = 100;
const RELEASE_FILE_MAX = 200 * 1024 * 1024;

let DocPicker = null;
try {
  DocPicker = require('expo-document-picker');
} catch (e) {
  DocPicker = null;
}

let ImgPicker = null;
try {
  ImgPicker = require('expo-image-picker');
} catch (e) {
  ImgPicker = null;
}

let FS = null;
try {
  FS = require('expo-file-system/legacy');
} catch (e) {
  try {
    FS = require('expo-file-system');
  } catch (e2) {
    FS = null;
  }
}

const VIEWS_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_views.json` : null;
const FREQ_MIN_VIEWS = 3;
let REPO_VIEWS = null;
let viewsLoading = null;
let viewsTimer = null;
async function ensureViews() {
  if (REPO_VIEWS) return REPO_VIEWS;
  if (!viewsLoading) {
    viewsLoading = (async () => {
      let data = {};
      if (VIEWS_FILE) {
        try {
          const info = await FS.getInfoAsync(VIEWS_FILE);
          if (info.exists) {
            const o = JSON.parse(await FS.readAsStringAsync(VIEWS_FILE));
            if (o && typeof o === 'object' && !Array.isArray(o)) data = o;
          }
        } catch (e) {
          data = {};
        }
      }
      REPO_VIEWS = data;
      return data;
    })();
  }
  return viewsLoading;
}
function saveViewsSoon() {
  if (!VIEWS_FILE) return;
  clearTimeout(viewsTimer);
  viewsTimer = setTimeout(async () => {
    try {
      const keys = Object.keys(REPO_VIEWS || {});
      if (keys.length > 200) {
        keys.sort((a, b) => REPO_VIEWS[b].t - REPO_VIEWS[a].t);
        keys.slice(200).forEach((k) => delete REPO_VIEWS[k]);
      }
      await FS.writeAsStringAsync(VIEWS_FILE, JSON.stringify(REPO_VIEWS));
    } catch (e) {
    }
  }, 800);
}
async function trackRepoView(owner, name) {
  if (!owner || !name) return;
  try {
    const v = await ensureViews();
    const k = `${owner}/${name}`;
    const cur = v[k] || { n: 0, t: 0 };
    v[k] = { n: cur.n + 1, t: Date.now() };
    saveViewsSoon();
  } catch (e) {
  }
}
async function frequentRepos() {
  try {
    const v = await ensureViews();
    return Object.keys(v)
      .filter((k) => v[k] && v[k].n >= FREQ_MIN_VIEWS)
      .sort((a, b) => v[b].n - v[a].n || v[b].t - v[a].t)
      .slice(0, 15);
  } catch (e) {
    return [];
  }
}

const IMPORTANT_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_important.json` : null;
async function loadImportant() {
  if (!IMPORTANT_FILE) return [];
  try {
    const info = await FS.getInfoAsync(IMPORTANT_FILE);
    if (!info.exists) return [];
    const arr = JSON.parse(await FS.readAsStringAsync(IMPORTANT_FILE));
    return Array.isArray(arr) ? arr.map(String) : [];
  } catch (e) {
    return [];
  }
}
function saveImportant(ids) {
  if (!IMPORTANT_FILE) return;
  FS.writeAsStringAsync(IMPORTANT_FILE, JSON.stringify(ids)).catch(() => {});
}

const PINNED_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_pinned_repos.json` : null;
async function loadPinned() {
  if (!PINNED_FILE) return [];
  try {
    const info = await FS.getInfoAsync(PINNED_FILE);
    if (!info.exists) return [];
    const arr = JSON.parse(await FS.readAsStringAsync(PINNED_FILE));
    return Array.isArray(arr) ? arr.map(String) : [];
  } catch (e) {
    return [];
  }
}
function savePinned(keys) {
  if (!PINNED_FILE) return;
  FS.writeAsStringAsync(PINNED_FILE, JSON.stringify(keys)).catch(() => {});
}

const DONE_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_done.json` : null;
async function loadDone() {
  if (!DONE_FILE) return [];
  try {
    const info = await FS.getInfoAsync(DONE_FILE);
    if (!info.exists) return [];
    const arr = JSON.parse(await FS.readAsStringAsync(DONE_FILE));
    return Array.isArray(arr) ? arr.map(String) : [];
  } catch (e) {
    return [];
  }
}
function saveDone(ids) {
  if (!DONE_FILE) return;
  FS.writeAsStringAsync(DONE_FILE, JSON.stringify(ids)).catch(() => {});
}

const LANG_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_lang.json` : null;
async function loadLangPref() {
  if (!LANG_FILE) return 'system';
  try {
    const info = await FS.getInfoAsync(LANG_FILE);
    if (!info.exists) return 'system';
    const v = JSON.parse(await FS.readAsStringAsync(LANG_FILE));
    return v === 'hu' || v === 'en' ? v : 'system';
  } catch (e) {
    return 'system';
  }
}
function saveLangPref(v) {
  if (!LANG_FILE) return;
  FS.writeAsStringAsync(LANG_FILE, JSON.stringify(v)).catch(() => {});
}

const DEPTH_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_depth.json` : null;
async function loadDepthPref() {
  if (!DEPTH_FILE) return true;
  try {
    const info = await FS.getInfoAsync(DEPTH_FILE);
    if (!info.exists) return true;
    return JSON.parse(await FS.readAsStringAsync(DEPTH_FILE)) !== false;
  } catch (e) {
    return true;
  }
}
function saveDepthPref(v) {
  if (!DEPTH_FILE) return;
  FS.writeAsStringAsync(DEPTH_FILE, JSON.stringify(!!v)).catch(() => {});
}
const FLUID_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_fluid.json` : null;
async function loadFluidPref() {
  if (!FLUID_FILE) return true;
  try {
    const info = await FS.getInfoAsync(FLUID_FILE);
    if (!info.exists) return true;
    return JSON.parse(await FS.readAsStringAsync(FLUID_FILE)) !== false;
  } catch (e) {
    return true;
  }
}
function saveFluidPref(v) {
  if (!FLUID_FILE) return;
  FS.writeAsStringAsync(FLUID_FILE, JSON.stringify(!!v)).catch(() => {});
}

let WebBrowserLib = null;
try {
  WebBrowserLib = require('expo-web-browser');
} catch (e) {
  WebBrowserLib = null;
}
const isGhHost = (u) => /^https?:\/\/(?:www\.)?github\.com(?:[/?#]|$)/i.test(String(u || ''));
function openExternal(url) {
  const u = String(url || '');
  if (Platform.OS === 'android' && WebBrowserLib && WebBrowserLib.openBrowserAsync && isGhHost(u)) {
    return WebBrowserLib.openBrowserAsync(u).catch(() => Linking.openURL(u));
  }
  return Linking.openURL(u);
}

const LINKS_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_links.json` : null;
async function loadLinksPref() {
  if (!LINKS_FILE) return true;
  try {
    const info = await FS.getInfoAsync(LINKS_FILE);
    if (!info.exists) return true;
    return JSON.parse(await FS.readAsStringAsync(LINKS_FILE)) !== false;
  } catch (e) {
    return true;
  }
}
function saveLinksPref(v) {
  if (!LINKS_FILE) return;
  FS.writeAsStringAsync(LINKS_FILE, JSON.stringify(!!v)).catch(() => {});
}
const UPDATE_DISMISS_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_update_dismissed.json` : null;
async function loadUpdateDismissed() {
  if (!UPDATE_DISMISS_FILE) return '';
  try {
    const info = await FS.getInfoAsync(UPDATE_DISMISS_FILE);
    if (!info.exists) return '';
    const v = JSON.parse(await FS.readAsStringAsync(UPDATE_DISMISS_FILE));
    return typeof v === 'string' ? v : '';
  } catch (e) {
    return '';
  }
}
function saveUpdateDismissed(tag) {
  if (!UPDATE_DISMISS_FILE) return;
  FS.writeAsStringAsync(UPDATE_DISMISS_FILE, JSON.stringify(String(tag || ''))).catch(() => {});
}
let LINKS_IN_APP = true;
const LinksPrefContext = React.createContext({ on: true, set: () => {} });

async function pickFiles() {
  if (!DocPicker) throw new Error('nopicker');
  const r = await DocPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true, type: '*/*' });
  if (!r || r.canceled || r.type === 'cancel') return [];
  const list = r.assets || (r.uri ? [r] : []);
  return list.map((a) => ({ uri: a.uri, name: a.name, size: a.size || 0, mime: a.mimeType || '' }));
}

const IMG_MIME_EXT = { 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif', 'image/avif': 'avif' };
const IMG_EXT_MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif', avif: 'image/avif' };

async function pickImages() {
  if (!ImgPicker) throw new Error('noimgpicker');
  const perm = ImgPicker.requestMediaLibraryPermissionsAsync ? await ImgPicker.requestMediaLibraryPermissionsAsync() : { granted: true };
  if (perm && perm.granted === false && perm.accessPrivileges !== 'limited') throw new Error('noperm');
  const r = await ImgPicker.launchImageLibraryAsync({
    mediaTypes: ImgPicker.MediaType ? ['images'] : ImgPicker.MediaTypeOptions.Images,
    allowsMultipleSelection: true,
    selectionLimit: 20,
    quality: 1,
    exif: false,
  });
  if (!r || r.canceled) return [];
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const used = new Set();
  return (r.assets || []).map((a, i) => {
    const uriName = String(a.uri || '').split('?')[0].split('/').pop() || '';
    const uriExt = (uriName.match(/\.([A-Za-z0-9]{2,5})$/) || [])[1];
    const mime = a.mimeType || IMG_EXT_MIME[(uriExt || '').toLowerCase()] || 'image/jpeg';
    const ext = (IMG_MIME_EXT[mime.toLowerCase()] || uriExt || 'jpg').toLowerCase();
    let nm = String(a.fileName || '').replace(/[\\/]/g, '_').trim();
    if (!nm || /^image\.(jpe?g|png)$/i.test(nm)) nm = `kep-${stamp}-${i + 1}.${ext}`;
    else if (!/\.[A-Za-z0-9]{2,5}$/.test(nm)) nm = `${nm}.${ext}`;
    while (used.has(nm.toLowerCase())) nm = nm.replace(/(\.[^.]+)?$/, (x) => `-${i + 1}${x}`);
    used.add(nm.toLowerCase());
    return { uri: a.uri, name: nm, size: a.fileSize || 0, mime, isImage: true };
  });
}

async function readBase64(uri) {
  if (FS && FS.readAsStringAsync) {
    return FS.readAsStringAsync(uri, { encoding: 'base64' });
  }
  const blob = await (await fetch(uri)).blob();
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result).split(',')[1] || '');
    fr.onerror = () => reject(new Error('read'));
    fr.readAsDataURL(blob);
  });
}

const parentDir = (p) => (p.includes('/') ? p.split('/').slice(0, -1).join('/') : '');
const joinPath = (d, n) => (d ? `${d}/${n}` : n);
const validPath = (p) => p.split('/').every((s) => s && s !== '.' && s !== '..' && s.toLowerCase() !== '.git');

async function putNew(owner, name, token, branch, path, b64, message) {
  const url = `/repos/${owner}/${name}/contents/${encPath(path)}`;
  try {
    await ghSend('PUT', url, token, { message, content: b64, ...(branch ? { branch } : {}) });
  } catch (e) {
    if (e && e.status === 404 && branch) await ghSend('PUT', url, token, { message, content: b64 });
    else throw e;
  }
}

async function runPool(items, limit, worker) {
  let next = 0;
  const n = Math.min(limit, items.length);
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (next < items.length) {
        const k = next++;
        await worker(items[k], k);
      }
    })
  );
}

async function commitFiles(owner, name, token, branch, files, message, onProgress) {
  const base = `/repos/${owner}/${name}`;
  let ref = null;
  try {
    ref = await ghGet(`${base}/git/ref/heads/${encPath(branch)}`, token);
  } catch (e) {
    if (!e || (e.status !== 404 && e.status !== 409)) throw e;
  }
  if (!ref) {
    for (let i = 0; i < files.length; i++) {
      onProgress && onProgress(i + 1, files.length);
      await ghSend('PUT', `${base}/contents/${encPath(files[i].path)}`, token, {
        message,
        content: await readBase64(files[i].uri),
      });
    }
    return;
  }
  const headSha = ref.object.sha;
  const head = await ghGet(`${base}/git/commits/${headSha}`, token);
  const tree = new Array(files.length);
  let doneBlobs = 0;
  onProgress && onProgress(0, files.length);
  await runPool(files, 3, async (f, i) => {
    const b = await ghSend('POST', `${base}/git/blobs`, token, { content: await readBase64(f.uri), encoding: 'base64' });
    tree[i] = { path: f.path, mode: '100644', type: 'blob', sha: b.sha };
    doneBlobs++;
    onProgress && onProgress(doneBlobs, files.length);
  });
  const t = await ghSend('POST', `${base}/git/trees`, token, { base_tree: head.tree.sha, tree });
  const c = await ghSend('POST', `${base}/git/commits`, token, { message, tree: t.sha, parents: [headSha] });
  await ghSend('PATCH', `${base}/git/refs/heads/${encPath(branch)}`, token, { sha: c.sha });
}

async function ghDelete(path, token) {
  if (!token) {
    const d = demoRoute('DELETE', path, {}, false);
    if (d !== undefined) return;
  }
  const res = await fetch(GH_API + path, {
    method: 'DELETE',
    headers: {
      Accept: 'application/vnd.github+json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) {
    const e = new Error(String(res.status));
    e.status = res.status;
    throw e;
  }
}

const repoToFeed = (r) => ({
  id: String(r.id),
  owner: r.owner.login,
  name: r.name,
  desc: r.description || '',
  lang: r.language || '–',
  stars: r.stargazers_count || 0,
  forks: r.forks_count || 0,
  trend: fmtDate(r.pushed_at || r.updated_at) || 'Találat',
  topics: Array.isArray(r.topics) ? r.topics.slice(0, 5) : [],
  tags: [],
  url: r.html_url,
  avatar: r.owner.avatar_url,
  demoArt: !!r._demo,
});

async function searchRepos(token, q) {
  const out = [];
  const seen = new Set();
  const push = (r) => {
    if (!r || !r.owner || seen.has(r.id)) return;
    seen.add(r.id);
    out.push(repoToFeed(r));
  };
  const direct = q.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  if (direct) {
    try {
      push(await ghGet(`/repos/${direct[1]}/${direct[2]}`, token));
    } catch (e) {}
  }
  try {
    const d = await ghGet(`/search/repositories?q=${encodeURIComponent(q)}&per_page=25`, token);
    ((d && d.items) || []).forEach(push);
  } catch (e) {
    if (!out.length) throw e;
  }
  return out;
}

async function uploadAsset(owner, name, token, relId, f, onProgress, onTask) {
  if (!token && isDemoRepo(owner, name)) return demoUploadAsset(owner, name, relId, f, onProgress);
  const url = `https://uploads.github.com/repos/${owner}/${name}/releases/${relId}/assets?name=${encodeURIComponent(f.name)}`;
  const headers = {
    Accept: 'application/vnd.github+json',
    'Content-Type': f.mime || 'application/octet-stream',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  if (FS && (FS.createUploadTask || FS.uploadAsync)) {
    const opts = {
      httpMethod: 'POST',
      uploadType: FS.FileSystemUploadType ? FS.FileSystemUploadType.BINARY_CONTENT : 0,
      headers,
    };
    let r;
    if (FS.createUploadTask) {
      const task = FS.createUploadTask(url, f.uri, opts, (p) => {
        if (onProgress && p && p.totalBytesExpectedToSend > 0) onProgress(p.totalBytesSent / p.totalBytesExpectedToSend);
      });
      onTask && onTask(task);
      r = await task.uploadAsync();
      if (!r) {
        const e = new Error('cancelled');
        e.cancelled = true;
        throw e;
      }
    } else {
      r = await FS.uploadAsync(url, f.uri, opts);
    }
    if (r.status < 200 || r.status >= 300) {
      const e = new Error(String(r.status));
      e.status = r.status;
      throw e;
    }
    return JSON.parse(r.body);
  }
  const blob = await (await fetch(f.uri)).blob();
  const res = await fetch(url, { method: 'POST', headers, body: blob });
  if (!res.ok) {
    const e = new Error(String(res.status));
    e.status = res.status;
    throw e;
  }
  return res.json();
}

const NO_WRITE = 'Nincs írási jogod ehhez a repóhoz (vagy a belépési token nem engedi a módosítást).';
const commitErr = (e) =>
  e && e.status === 422
    ? 'Ilyen nevű fájl már létezik ezen az útvonalon.'
    : e && e.status === 409
    ? 'Az ág közben megváltozott a GitHubon. Próbáld újra.'
    : e && (e.status === 403 || e.status === 404)
    ? NO_WRITE
    : `Nem sikerült menteni (${e && e.status ? 'HTTP ' + e.status : (e && e.message) || 'ismeretlen hiba'}).`;

const encPath = (p) => p.split('/').map(encodeURIComponent).join('/');
const errText = (e) =>
  e && e.status === 404
    ? 'Nem található (vagy privát, és nincs hozzáférésed).'
    : e && e.status === 403
    ? 'A GitHub átmenetileg korlátozta a kéréseket. Próbáld később.'
    : 'Nem sikerült betölteni. Ellenőrizd az internetkapcsolatot.';

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function toBase64(str) {
  const bytes = [];
  for (let i = 0; i < str.length; i++) {
    const c = str.codePointAt(i);
    if (c > 0xffff) i++;
    if (c < 0x80) bytes.push(c);
    else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else bytes.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    out += B64[b0 >> 2] + B64[((b0 & 3) << 4) | ((b1 || 0) >> 4)];
    out += b1 === undefined ? '=' : B64[((b1 & 15) << 2) | ((b2 || 0) >> 6)];
    out += b2 === undefined ? '=' : B64[b2 & 63];
  }
  return out;
}

const fmtSize = (b) =>
  b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : b >= 1024 ? Math.round(b / 1024) + ' KB' : b + ' B';
const fmtDate = (iso) => {
  const d = iso ? new Date(iso) : null;
  if (!d || isNaN(d.getTime())) return '';
  if (CUR_LANG === 'en') return `${EN_MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  return `${d.getFullYear()}. ${HU_MONTHS[d.getMonth()]} ${d.getDate()}.`;
};
const decodeEnt = (s) =>
  s
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&');
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function resolveRepoPath(rel, dir) {
  let p = String(rel).split('#')[0].split('?')[0];
  try {
    p = decodeURIComponent(p);
  } catch (e) {}
  const parts = p.startsWith('/') ? [] : String(dir || '').split('/').filter(Boolean);
  p.split('/').forEach((s) => {
    if (s === '..') parts.pop();
    else if (s && s !== '.') parts.push(s);
  });
  return parts.join('/');
}
const isAbsUrl = (u) => /^(https?:)?\/\//i.test(u) || /^data:/i.test(u);
const ghRawUrl = (u) => {
  const m = u.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)$/i);
  if (m) return `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3].split('?')[0]}`;
  return u.startsWith('//') ? 'https:' + u : u;
};

const imgCache = new Map();
function loadRepoImage(owner, name, path, token) {
  const key = `${owner}/${name}/${path}`;
  if (imgCache.has(key)) return imgCache.get(key);
  const p = (async () => {
    const j = await ghGet(`/repos/${owner}/${name}/contents/${encPath(path)}`, token);
    let b64 = j && j.encoding === 'base64' ? String(j.content || '').replace(/\s/g, '') : '';
    if (!b64 && j && j.sha) {
      const b = await ghGet(`/repos/${owner}/${name}/git/blobs/${j.sha}`, token);
      b64 = String(b.content || '').replace(/\s/g, '');
    }
    if (!b64) throw new Error('empty');
    const ext = (path.split('.').pop() || '').toLowerCase();
    return `data:${MIME[ext] || 'image/png'};base64,${b64}`;
  })();
  imgCache.set(key, p);
  if (imgCache.size > 40) imgCache.delete(imgCache.keys().next().value);
  p.catch(() => imgCache.delete(key));
  return p;
}

const BADGE_RE =
  /img\.shields\.io|badgen\.net|badge\.fury\.io|badges?\.|\/badge(\.svg|\/|\?)|travis-ci|codecov\.io|coveralls\.io|github\.com\/[^/]+\/[^/]+\/(actions|workflows)/i;

const INLINE_RULES = [
  { k: 'esc', re: /\\([!-\/:-@\[-`{-~])/ },
  { k: 'limg', re: /\[!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\)/ },
  { k: 'img', re: /!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\)/ },
  { k: 'link', re: /\[((?:[^\[\]]|\[[^\]]*\])+)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\)/ },
  { k: 'html', re: /<img\b[^>]*>/i },
  { k: 'code', re: /`([^`]+)`/ },
  { k: 'bi', re: /\*\*\*(?=\S)(.+?)(?<=\S)\*\*\*|(?<![A-Za-z0-9_])___(?=\S)(.+?)(?<=\S)___(?![A-Za-z0-9_])/ },
  { k: 'bold', re: /\*\*(?=\S)(.+?)(?<=\S)\*\*|(?<![A-Za-z0-9_])__(?=\S)(.+?)(?<=\S)__(?![A-Za-z0-9_])/ },
  { k: 'strike', re: /~~(.+?)~~/ },
  { k: 'ital', re: /\*([^*\s](?:[^*]*?[^*\s])?)\*|(?<![A-Za-z0-9_])_([^_\s](?:[^_]*?[^_\s])?)_(?![A-Za-z0-9_])/ },
  { k: 'auto', re: /<(https?:\/\/[^>\s]+)>/ },
  { k: 'at', re: /(?<![\w@.\/])@([A-Za-z0-9][A-Za-z0-9-]{0,38})(?![\w\/-])/ },
  { k: 'emoji', re: /:([a-z0-9_+-]+):/ },
  { k: 'url', re: /https?:\/\/[^\s<>()\[\]]+/ },
];

const EMOJI = {
  tada: '🎉', rocket: '🚀', sparkles: '✨', fire: '🔥', bug: '🐛', warning: '⚠️', white_check_mark: '✅',
  x: '❌', heavy_check_mark: '✔️', star: '⭐', star2: '🌟', zap: '⚡', memo: '📝', book: '📖', books: '📚',
  package: '📦', lock: '🔒', key: '🔑', wrench: '🔧', hammer: '🔨', gear: '⚙️', art: '🎨', bulb: '💡',
  point_right: '👉', '+1': '👍', '-1': '👎', thumbsup: '👍', thumbsdown: '👎', heart: '❤️', eyes: '👀',
  link: '🔗', computer: '💻', iphone: '📱', smile: '😄', wave: '👋', pray: '🙏', construction: '🚧',
  hourglass: '⏳', information_source: 'ℹ️', question: '❓', mag: '🔍', bar_chart: '📊',
  globe_with_meridians: '🌐', hungary: '🇭🇺', checkered_flag: '🏁', penguin: '🐧', apple: '🍎',
  robot: '🤖', cloud: '☁️', house: '🏠', bell: '🔔', calendar: '📅', trophy: '🏆', coffee: '☕',
};

function parseInline(s, st, out) {
  let rest = s;
  while (rest) {
    let best = null;
    for (const r of INLINE_RULES) {
      const m = r.re.exec(rest);
      if (m && (!best || m.index < best.m.index)) best = { r, m };
    }
    if (!best) {
      out.push({ ...st, text: rest });
      break;
    }
    const { r, m } = best;
    if (m.index > 0) out.push({ ...st, text: rest.slice(0, m.index) });
    let len = m[0].length;
    switch (r.k) {
      case 'limg':
        out.push({ img: true, alt: m[1], src: m[2], href: m[3] });
        break;
      case 'img':
        out.push({ img: true, alt: m[1], src: m[2], href: st.href });
        break;
      case 'link':
        parseInline(m[1], { ...st, href: m[2] }, out);
        break;
      case 'html': {
        const attr = (n) => {
          const a = m[0].match(new RegExp(n + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i'));
          return a ? a[1] || a[2] || a[3] || '' : '';
        };
        const w = parseInt(attr('width'), 10);
        if (attr('src')) out.push({ img: true, alt: attr('alt'), src: attr('src'), width: w > 0 ? w : null, href: st.href });
        break;
      }
      case 'code':
        out.push({ ...st, text: m[1], code: true });
        break;
      case 'esc':
        out.push({ ...st, text: m[1] });
        break;
      case 'bi':
        parseInline(m[1] || m[2], { ...st, bold: true, ital: true }, out);
        break;
      case 'bold':
        parseInline(m[1] || m[2], { ...st, bold: true }, out);
        break;
      case 'strike':
        parseInline(m[1], { ...st, strike: true }, out);
        break;
      case 'ital':
        parseInline(m[1] || m[2], { ...st, ital: true }, out);
        break;
      case 'auto':
        out.push({ ...st, text: m[1], href: m[1] });
        break;
      case 'at':
        out.push({ ...st, text: m[0], href: `https://github.com/${m[1]}` });
        break;
      case 'emoji':
        out.push({ ...st, text: EMOJI[m[1]] || m[0] });
        break;
      case 'url': {
        const u = m[0].replace(/[.,;:!?'"]+$/, '');
        len = u.length;
        out.push({ ...st, text: u, href: st.href || u });
        break;
      }
      default:
        break;
    }
    rest = rest.slice(m.index + len);
  }
  return out;
}

const AL_C = '\u0001C';
const AL_O = '\u0001O';
const AL_E = '\u0001E';

function htmlTableToMd(tbl) {
  const cellText = (s) =>
    s
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<li\b[^>]*>/gi, '• ')
      .replace(/<(?!img\b|https?:)[^>\n]*>/gi, ' ')
      .replace(/(^|\n)\s*#{1,6}\s+/g, ' ')
      .replace(/\s*\n\s*/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .replace(/\|/g, '\\|')
      .trim();
  const alignOf = (attrs) => {
    const a = attrs.match(/align\s*=\s*["']?(left|center|right)/i) || attrs.match(/text-align\s*:\s*(left|center|right)/i);
    return a ? a[1].toLowerCase() : '';
  };
  const rows = [];
  const trRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let tm;
  while ((tm = trRe.exec(tbl))) {
    const cells = [];
    const tdRe = /<(td|th)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
    let cm;
    let allTh = true;
    while ((cm = tdRe.exec(tm[1]))) {
      if (cm[1].toLowerCase() !== 'th') allTh = false;
      const span = Math.max(1, Math.min(12, parseInt((cm[2].match(/colspan\s*=\s*["']?(\d+)/i) || [])[1], 10) || 1));
      cells.push({ t: cellText(cm[3]), a: alignOf(cm[2]) });
      for (let s = 1; s < span; s++) cells.push({ t: '', a: '' });
    }
    if (cells.length) rows.push({ th: allTh, cells });
  }
  if (!rows.length) return '';
  const cols = Math.max(...rows.map((r) => r.cells.length));
  const hasHead = rows[0].th;
  const line = (cells) => `| ${Array.from({ length: cols }, (_, i) => (cells[i] ? cells[i].t : '')).join(' | ')} |`;
  const aligns = Array.from({ length: cols }, (_, i) => {
    const a = rows[0].cells[i] ? rows[0].cells[i].a : '';
    return a === 'center' ? ':---:' : a === 'right' ? '---:' : '---';
  });
  const out = [hasHead ? line(rows[0].cells) : line([]), `| ${aligns.join(' | ')} |`];
  rows.slice(hasHead ? 1 : 0).forEach((r) => out.push(line(r.cells)));
  return `\n\n${out.join('\n')}\n\n`;
}

function htmlToMd(t) {
  const centered = (a) => /align\s*=\s*["']?center/i.test(a) || /text-align\s*:\s*center/i.test(a);
  return t
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<img\b[^>]*>/gi, (m) => m.replace(/\s*\n\s*/g, ' '))
    .replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (all, attrs, inner) => {
      const h = attrs.match(/href\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const body = inner.replace(/\s*\n\s*/g, ' ').trim();
      if (!h) return body;
      return body ? `[${body}](${h[1] || h[2] || ''})` : '';
    })
    .replace(/<h([1-6])\b([^>]*)>([\s\S]*?)<\/h\1>/gi, (a, n, attrs, inner) => {
      const line = `${'#'.repeat(+n)} ${inner.replace(/\s*\n\s*/g, ' ').trim()}`;
      return centered(attrs) ? `\n${AL_C}\n${line}\n${AL_E}\n` : `\n${line}\n`;
    })
    .replace(/<center\b[^>]*>/gi, `\n${AL_C}\n`)
    .replace(/<\/center>/gi, `\n${AL_E}\n`)
    .replace(/<(p|div)\b([^>]*)>/gi, (a, tag, attrs) => `\n${centered(attrs) ? AL_C : AL_O}\n`)
    .replace(/<\/(p|div)>/gi, `\n${AL_E}\n`)
    .replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**')
    .replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, '*$2*')
    .replace(/<(code|kbd)\b[^>]*>([\s\S]*?)<\/\1>/gi, '`$2`')
    .replace(/<table\b[\s\S]*?<\/table>/gi, htmlTableToMd)
    .replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<\/li>/gi, '')
    .replace(/<hr\s*\/?>/gi, '\n---\n')
    .replace(/<br\s*\/?>/gi, '  \n')
    .replace(/<\/tr>/gi, '\n\n')
    .replace(/<\/(td|th)>/gi, ' ')
    .replace(/<(?!img\b|https?:)[^>\n]*>/gi, '');
}

function mapOutsideFences(text, fn) {
  const out = [];
  let buf = [];
  let fence = null;
  const flush = () => {
    if (buf.length) {
      out.push(fn(buf.join('\n')));
      buf = [];
    }
  };
  text.split('\n').forEach((ln) => {
    const m = ln.match(/^\s*(```+|~~~+)/);
    if (fence) {
      out.push(ln);
      if (m && m[1][0] === fence[0] && m[1].length >= fence.length) fence = null;
    } else if (m) {
      flush();
      fence = m[1];
      out.push(ln);
    } else buf.push(ln);
  });
  flush();
  return out.join('\n');
}

function splitDetails(t) {
  const out = [];
  let last = 0;
  const re = /<details\b[^>]*>([\s\S]*?)<\/details>/gi;
  let m;
  while ((m = re.exec(t))) {
    if (m.index > last) out.push({ md: t.slice(last, m.index) });
    const inner = m[1];
    const sm = inner.match(/<summary\b[^>]*>([\s\S]*?)<\/summary>/i);
    out.push({
      summary: sm ? sm[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() : '',
      body: sm ? inner.replace(sm[0], '') : inner,
    });
    last = m.index + m[0].length;
  }
  if (last < t.length) out.push({ md: t.slice(last) });
  return out;
}

const svgCache = new Map();

function prepSvg(xml) {
  let s = String(xml)
    .replace(/<\?xml[\s\S]*?\?>/g, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .trim();
  const m = s.match(/<svg\b[^>]*>/i);
  if (!m) throw new Error('svg');
  const tag = m[0];
  const num = (a) => {
    const t = tag.match(new RegExp(`\\s${a}\\s*=\\s*["']([\\d.]+)(?:px)?["']`, 'i'));
    return t ? parseFloat(t[1]) : 0;
  };
  let w = num('width');
  let h = num('height');
  const vb = tag.match(/\sviewBox\s*=\s*["']\s*([-\d.eE]+)[\s,]+([-\d.eE]+)[\s,]+([-\d.eE]+)[\s,]+([-\d.eE]+)\s*["']/i);
  if (vb) {
    const vw = parseFloat(vb[3]);
    const vh = parseFloat(vb[4]);
    if (!w || !h) {
      if (w && vw) h = (w * vh) / vw;
      else if (h && vh) w = (h * vw) / vh;
      else {
        w = vw;
        h = vh;
      }
    }
  } else if (w && h) {
    s = s.replace(tag, tag.replace(/<svg/i, `<svg viewBox="0 0 ${w} ${h}"`));
  }
  if (!w || !h) throw new Error('svg size');
  const ff = Platform.OS === 'ios' ? 'Verdana' : 'sans-serif';
  s = s.replace(/font-family\s*=\s*"[^"]*"/g, `font-family="${ff}"`).replace(/font-family\s*=\s*'[^']*'/g, `font-family="${ff}"`);
  return { xml: s, w, h };
}

function fetchSvg(clean, ctx) {
  const key = `${ctx.owner}/${ctx.name}/${ctx.dir}|${clean}`;
  if (svgCache.has(key)) return svgCache.get(key);
  const p = (async () => {
    let xml = null;
    if (/^data:image\/svg\+xml/i.test(clean)) {
      const body = clean.slice(clean.indexOf(',') + 1);
      xml = /;base64,/i.test(clean) ? null : decodeURIComponent(body);
      if (xml == null) throw new Error('data');
    } else {
      const same = isAbsUrl(clean)
        ? clean.match(
            new RegExp(
              `^https?://(?:github\\.com/${escRe(ctx.owner)}/${escRe(ctx.name)}/(?:blob|raw)/[^/]+/|raw\\.githubusercontent\\.com/${escRe(ctx.owner)}/${escRe(ctx.name)}/[^/]+/)(.+)$`,
              'i'
            )
          )
        : null;
      if (!isAbsUrl(clean) || same) {
        const path = same ? resolveRepoPath(same[1], '') : resolveRepoPath(clean, ctx.dir);
        try {
          xml = await ghGet(`/repos/${ctx.owner}/${ctx.name}/contents/${encPath(path)}`, ctx.token, true);
        } catch (e) {
          if (!same) throw e;
        }
      }
      if (xml == null) {
        const res = await fetch(ghRawUrl(clean), { headers: { Accept: 'image/svg+xml,*/*' } });
        if (!res.ok) throw new Error(String(res.status));
        xml = await res.text();
      }
    }
    return prepSvg(xml);
  })();
  svgCache.set(key, p);
  if (svgCache.size > 60) svgCache.delete(svgCache.keys().next().value);
  p.catch(() => svgCache.delete(key));
  return p;
}

function MdSvg({ src, alt, width, ctx, center }) {
  const [svg, setSvg] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    setSvg(null);
    setFailed(false);
    fetchSvg(src, ctx)
      .then((v) => alive && setSvg(v))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [src, ctx.owner, ctx.name, ctx.dir, ctx.token]);

  if (failed) {
    if (BADGE_RE.test(src)) {
      if (!alt) return null;
      return (
        <View style={styles.mdBadge}>
          <Text style={styles.mdBadgeText} numberOfLines={1}>{decodeEnt(alt)}</Text>
        </View>
      );
    }
    return (
      <View style={styles.mdImgFail}>
        <Ionicons name="image-outline" size={15} color={C.muted} />
        <Text style={styles.mdImgFailText} numberOfLines={1}>{alt ? decodeEnt(alt) : tr('SVG kép')}</Text>
      </View>
    );
  }
  if (!svg) return <View style={{ width: 64, height: BADGE_RE.test(src) ? 20 : 40 }} />;
  const ww = Number(width) || 0;
  const w = ww || svg.w;
  const h = ww ? (svg.h * ww) / svg.w : svg.h;
  return (
    <View style={{ width: w, maxWidth: '100%', aspectRatio: w / h, alignSelf: center ? 'center' : 'flex-start' }}>
      <SvgXml xml={svg.xml} width="100%" height="100%" onError={() => setFailed(true)} />
    </View>
  );
}

function MdImage({ src, alt, width, href, ctx, center }) {
  const clean = String(src || '').trim();
  const isSvg = /\.svg(\?|#|$)/i.test(clean) || /img\.shields\.io|badgen\.net/i.test(clean);
  const [uri, setUri] = useState(null);
  const [size, setSize] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setUri(null);
    setSize(null);
    setFailed(false);
    if (!clean || isSvg) return undefined;
    if (/^(data:|file:|content:|ph:|assets-library:)/i.test(clean)) {
      setUri(clean);
      return undefined;
    }
    const same = isAbsUrl(clean)
      ? clean.match(
          new RegExp(
            `^https?://(?:github\\.com/${escRe(ctx.owner)}/${escRe(ctx.name)}/(?:blob|raw)/[^/]+/|raw\\.githubusercontent\\.com/${escRe(ctx.owner)}/${escRe(ctx.name)}/[^/]+/)(.+)$`,
            'i'
          )
        )
      : null;
    if (isAbsUrl(clean) && !same) {
      setUri(ghRawUrl(clean));
      return undefined;
    }
    const path = same ? resolveRepoPath(same[1], '') : resolveRepoPath(clean, ctx.dir);
    loadRepoImage(ctx.owner, ctx.name, path, ctx.token)
      .then((u) => alive && setUri(u))
      .catch(() => {
        if (!alive) return;
        if (same) setUri(ghRawUrl(clean));
        else setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [clean, isSvg, ctx.owner, ctx.name, ctx.dir, ctx.token]);

  useEffect(() => {
    if (!uri) return undefined;
    let alive = true;
    Image.getSize(
      uri,
      (w, h) => alive && (w && h ? setSize({ w, h }) : setFailed(true)),
      () => alive && setFailed(true)
    );
    return () => {
      alive = false;
    };
  }, [uri]);

  const open = href ? () => ctx.onLink(href) : undefined;
  let body;
  if (isSvg) {
    body = <MdSvg src={clean} alt={alt} width={width} ctx={ctx} center={center} />;
  } else if (failed) {
    body = (
      <View style={styles.mdImgFail}>
        <Ionicons name="image-outline" size={15} color={C.muted} />
        <Text style={styles.mdImgFailText} numberOfLines={1}>{alt ? decodeEnt(alt) : tr('A kép nem tölthető be')}</Text>
      </View>
    );
  } else if (!uri || !size) {
    body = (
      <View style={styles.mdImgLoad}>
        <ActivityIndicator size="small" color={C.dim} />
      </View>
    );
  } else {
    body = (
      <Image
        source={{ uri }}
        resizeMode="contain"
        style={{
          width: '100%',
          maxWidth: width || size.w,
          aspectRatio: size.w / size.h,
          alignSelf: center ? 'center' : 'flex-start',
        }}
      />
    );
  }
  const wrapStyle = { maxWidth: '100%' };
  return open ? (
    <Pressable onPress={open} style={wrapStyle}>{body}</Pressable>
  ) : (
    <View style={wrapStyle}>{body}</View>
  );
}

function Inline({ text, ctx, center, textStyle }) {
  const groups = useMemo(() => {
    let nodes = parseInline(String(text), {}, []);
    if (nodes.some((n) => n.img)) nodes = nodes.filter((n) => n.img || (n.text && n.text.trim()));
    const g = [];
    nodes.forEach((n) => {
      const t = n.img ? 'img' : 'text';
      const last = g[g.length - 1];
      if (last && last.t === t) last.items.push(n);
      else g.push({ t, items: [n] });
    });
    return g;
  }, [text]);
  if (!groups.length) return null;
  return (
    <View style={{ width: '100%' }}>
      {groups.map((g, gi) =>
        g.t === 'img' ? (
          <View key={gi} style={[styles.mdImgRow, center && { justifyContent: 'center' }]}>
            {g.items.map((im, ii) => (
              <MdImage key={ii} src={im.src} alt={im.alt} width={im.width} href={im.href} ctx={ctx} center={center} />
            ))}
          </View>
        ) : (
          <Text key={gi} style={[styles.mdP, textStyle, center && { textAlign: 'center' }]}>
            {g.items.map((n, ni) => (
              <Text
                key={ni}
                style={[
                  n.bold && styles.mdBold,
                  n.ital && styles.mdItal,
                  n.strike && styles.mdStrike,
                  n.code && styles.mdInlineCode,
                  n.href && styles.mdLink,
                ]}
                onPress={n.href ? () => ctx.onLink(n.href) : undefined}
              >
                {n.code ? n.text : decodeEnt(n.text)}
              </Text>
            ))}
          </Text>
        )
      )}
    </View>
  );
}

const mdPlainCell = (s) =>
  String(s || '')
    .replace(/!\[[^\]]*\]\([^)]*\)|<img[^>]*>/g, 'WWWWWWW')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*`_~]/g, '');

function MdTable({ head, rows, aligns, ctx }) {
  const hasHead = head.some((h) => String(h || '').trim());
  const all = useMemo(() => (hasHead ? [head, ...rows] : rows), [head, rows, hasHead]);
  const cols = head.length;
  const [avail, setAvail] = useState(0);
  const [nat, setNat] = useState(null);
  const [late, setLate] = useState(false);

  const probes = useMemo(() => {
    const l = [];
    for (let c = 0; c < cols; c++) {
      const idx = all
        .map((r, ri) => [ri, mdPlainCell(r[c]).length])
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map((x) => x[0]);
      if (!idx.includes(0)) idx.push(0);
      idx.forEach((ri) => l.push({ c, ri, t: mdPlainCell(all[ri][c]) }));
    }
    return l;
  }, [all, cols]);
  const got = useMemo(() => ({}), [probes]);
  const onProbe = (i, c, w) => {
    got[i] = [c, w];
    if (Object.keys(got).length === probes.length) {
      const m = new Array(cols).fill(0);
      Object.keys(got).forEach((key) => {
        m[got[key][0]] = Math.max(m[got[key][0]], got[key][1]);
      });
      setNat({ probes, m });
    }
  };
  useEffect(() => {
    const t = setTimeout(() => setLate(true), 300);
    return () => clearTimeout(t);
  }, []);

  const est = [];
  for (let c = 0; c < cols; c++) {
    const longest = Math.max(...all.map((r) => mdPlainCell(r[c]).length));
    est.push(Math.min(320, Math.max(64, longest * 8.6 + 28)));
  }
  const measured = !!nat && nat.probes === probes;
  const natW = measured ? nat.m.map((w) => Math.max(40, Math.ceil(w) + 28)) : est;
  const total = natW.reduce((a, b) => a + b, 0);
  const room = avail ? avail - 2 : 0;
  let widths = natW;
  if (room && total > room) {
    const minW = natW.map((w) => Math.min(w, 110));
    const slack = natW.reduce((s, w, i) => s + w - minW[i], 0);
    const kk = slack > 0 ? Math.min(1, (total - room) / slack) : 0;
    widths = natW.map((w, i) => Math.round(w - (w - minW[i]) * kk));
  }
  const tableW = widths.reduce((a, b) => a + b, 0) + 2;

  return (
    <View style={{ marginBottom: 16 }} onLayout={(e) => setAvail(Math.round(e.nativeEvent.layout.width))}>
      <ScrollView
        horizontal
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        style={{ width: avail ? Math.min(tableW, avail) : tableW, opacity: measured || late ? 1 : 0 }}
      >
        <View style={styles.mdTableWrap}>
          {all.map((r, ri) => (
            <View
              key={ri}
              style={[
                styles.mdTr,
                hasHead && ri === 0 && styles.mdTrHead,
                (hasHead ? ri > 0 && ri % 2 === 0 : ri % 2 === 1) && styles.mdTrAlt,
                ri === all.length - 1 && { borderBottomWidth: 0 },
              ]}
            >
              {widths.map((w, ci) => {
                const a = (aligns && aligns[ci]) || 'left';
                return (
                  <View key={ci} style={[styles.mdTd, { width: w }, ci === widths.length - 1 && { borderRightWidth: 0 }]}>
                    <Inline
                      text={r[ci] || ''}
                      ctx={ctx}
                      center={a === 'center'}
                      textStyle={[styles.mdCell, hasHead && ri === 0 && styles.mdBold, { textAlign: a }]}
                    />
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      </ScrollView>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: 3000, opacity: 0 }}>
        {probes.map((p, i) => (
          <View key={i} style={{ alignSelf: 'flex-start' }} onLayout={(e) => onProbe(i, p.c, e.nativeEvent.layout.width)}>
            <Text style={[styles.mdP, styles.mdCell, hasHead && p.ri === 0 && styles.mdBold]}>{p.t}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function MdDetails({ summary, body, ctx }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.mdDetails}>
      <Btn style={styles.mdSummary} onPress={() => setOpen((o) => !o)}>
        <Ionicons name={open ? 'caret-down' : 'caret-forward'} size={14} color="#f0f6fc" />
        <Text style={styles.mdSummaryText}>{summary || tr('Részletek')}</Text>
      </Btn>
      {open && (
        <View style={{ paddingTop: 8 }}>
          <MiniMd text={body} ctx={ctx} />
        </View>
      )}
    </View>
  );
}

const MD_ALERTS = {
  NOTE: { label: 'Note', icon: 'information-circle-outline', color: '#4493f8', line: '#1f6feb' },
  TIP: { label: 'Tip', icon: 'bulb-outline', color: '#3fb950', line: '#238636' },
  IMPORTANT: { label: 'Important', icon: 'chatbox-ellipses-outline', color: '#ab7df8', line: '#8957e5' },
  WARNING: { label: 'Warning', icon: 'warning-outline', color: '#d29922', line: '#9e6a03' },
  CAUTION: { label: 'Caution', icon: 'stop-circle-outline', color: '#f85149', line: '#da3633' },
};

const HL_COL = { c: '#9198a1', s: '#a5d6ff', n: '#79c0ff', k: '#ff7b72', f: '#d2a8ff' };
const HL_KW = new Set(
  (
    'abstract and as assert async await break case catch class const continue def default defer del do elif else enum except export extends final finally fn for from func function go if impl implements import in instanceof interface is lambda let match mod namespace new not of or package pass private protected pub public raise return static struct super switch throw trait try type typeof use using val var void where while with yield'
  ).split(' ')
);
const HL_CONST = new Set('true false null nil none undefined this self True False None NULL'.split(' '));
const HL_HASH = /^(sh|bash|zsh|shell|python|py|ruby|rb|yaml|yml|toml|dockerfile|makefile|perl|ini|conf|powershell|ps1|r|elixir|ex)$/i;
const HL_DASH = /^(sql|lua|hs|haskell)$/i;
const HL_PLAIN = /^(text|txt|plain|plaintext|log|console|output|markdown|md|html|xml|svg|vue)$/i;
const HL_C_COM = /\/\/[^\n]*|\/\*[\s\S]*?\*\//;
const HL_D_COM = /--[^\n]*|\/\*[\s\S]*?\*\//;
const HL_H_COM = /(?<=^|\s)#[^\n]*/;
const HL_STR = /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/;
const HL_NUM = /\b0x[0-9a-fA-F]+\b|\b\d+(?:\.\d+)?\b/;
const HL_WORD = /[A-Za-z_$][\w$]*/;

function highlightCode(code, lang) {
  const l = String(lang || '').toLowerCase();
  if (!l || HL_PLAIN.test(l)) return code;
  if (l === 'diff' || l === 'patch') {
    const ls = code.split('\n');
    return ls.map((ln, i) => {
      const add = ln.startsWith('+') && !ln.startsWith('+++');
      const del = ln.startsWith('-') && !ln.startsWith('---');
      return (
        <Text
          key={i}
          style={add ? { color: '#aff5b4', backgroundColor: '#033a16' } : del ? { color: '#ffdcd7', backgroundColor: '#67060c' } : null}
        >
          {ln + (i < ls.length - 1 ? '\n' : '')}
        </Text>
      );
    });
  }
  const com = HL_HASH.test(l) ? HL_H_COM : HL_DASH.test(l) ? HL_D_COM : HL_C_COM;
  const re = new RegExp(`(${com.source})|(${HL_STR.source})|(${HL_NUM.source})|(${HL_WORD.source})`, 'gm');
  const out = [];
  let last = 0;
  let n = 0;
  let m;
  const put = (t, col) => {
    if (!t) return;
    out.push(col ? <Text key={n++} style={{ color: col }}>{t}</Text> : t);
  };
  while ((m = re.exec(code))) {
    if (m[0] === '') {
      re.lastIndex++;
      continue;
    }
    put(code.slice(last, m.index));
    let col = null;
    if (m[1]) col = HL_COL.c;
    else if (m[2]) col = HL_COL.s;
    else if (m[3]) col = HL_COL.n;
    else if (HL_KW.has(m[4])) col = HL_COL.k;
    else if (HL_CONST.has(m[4])) col = HL_COL.n;
    else if (code.charAt(re.lastIndex) === '(') col = HL_COL.f;
    put(m[0], col);
    last = re.lastIndex;
  }
  put(code.slice(last));
  return out;
}

function renderBlocks(text, ctx, kp, tstyle) {
  const lines = text.replace(/\r/g, '').split('\n').slice(0, MD_MAX_LINES);
  const out = [];
  const stack = [];
  let para = [];
  let indents = [];
  let k = 0;
  let afterList = false;
  const center = () => stack.some(Boolean);
  const endList = () => {
    indents = [];
    if (afterList) {
      out.push(<View key={`${kp}s${k++}`} style={{ height: 14 }} />);
      afterList = false;
    }
  };
  const pushHeading = (txt, lv) => {
    const size = [32, 24, 20, 16, 14, 13.6][lv - 1];
    const slug = mdSlug(txt);
    const reg = (r) => {
      if (!r || !ctx.anchors) return;
      let s = slug;
      let n = 0;
      while (ctx.anchors.has(s) && ctx.anchors.get(s) !== r) s = `${slug}-${++n}`;
      ctx.anchors.set(s, r);
      const al = ctx.slugAlias && ctx.slugAlias.get(slug);
      if (al && !ctx.anchors.has(al)) ctx.anchors.set(al, r);
    };
    out.push(
      <View
        key={`${kp}h${k++}`}
        ref={reg}
        collapsable={false}
        style={[
          styles.mdHWrap,
          kp === 'm0' && out.length === 0 && { marginTop: 0 },
          lv <= 2 && styles.mdHBorder,
          lv <= 2 && { paddingBottom: Math.round(size * 0.3 * 10) / 10 },
        ]}
      >
        <Inline
          text={txt}
          ctx={ctx}
          center={center()}
          textStyle={[styles.mdH, { fontSize: size, lineHeight: Math.round(size * 1.25) }, lv === 6 && { color: '#9198a1' }]}
        />
      </View>
    );
  };
  const flushPara = () => {
    if (!para.length) return;
    let s = '';
    para.forEach((l, idx) => {
      if (idx > 0) s += /( {2,}|\\)$/.test(para[idx - 1]) ? '\n' : ' ';
      s += l.trim();
    });
    out.push(
      <View key={`${kp}p${k++}`} style={styles.mdBlock}>
        <Inline text={s} ctx={ctx} center={center()} textStyle={tstyle} />
      </View>
    );
    para = [];
  };
  let i = 0;
  while (i < lines.length) {
    const raw = lines[i];
    if (raw.startsWith('\u0001')) {
      flushPara();
      const c = raw[1];
      if (c === 'C') stack.push(true);
      else if (c === 'O') stack.push(false);
      else stack.pop();
      i++;
      continue;
    }
    const f = raw.match(/^\s*(```+|~~~+)\s*([\w+#.-]*)/);
    if (f) {
      flushPara();
      endList();
      const code = [];
      const closer = new RegExp('^\\s*' + (f[1][0] === '`' ? '`' : '~') + '{' + f[1].length + ',}\\s*$');
      i++;
      while (i < lines.length && !closer.test(lines[i])) {
        code.push(lines[i]);
        i++;
      }
      i++;
      out.push(
        <ScrollView
          key={`${kp}c${k++}`}
          horizontal
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          style={styles.mdCode}
          contentContainerStyle={{ padding: 16 }}
        >
          <Text style={styles.mdCodeText} selectable>{highlightCode(code.join('\n'), f[2])}</Text>
        </ScrollView>
      );
      continue;
    }
    if (!raw.trim()) {
      flushPara();
      i++;
      continue;
    }
    if (para.length && /^\s{0,3}(=+|-{2,})\s*$/.test(raw)) {
      const lv = raw.trim()[0] === '=' ? 1 : 2;
      const txt = para.map((l) => l.trim()).join(' ');
      para = [];
      endList();
      pushHeading(txt, lv);
      i++;
      continue;
    }
    const h = raw.match(/^\s{0,3}(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/);
    if (h) {
      flushPara();
      endList();
      pushHeading(h[2], h[1].length);
      i++;
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(raw)) {
      flushPara();
      endList();
      out.push(<View key={`${kp}r${k++}`} style={styles.mdHr} />);
      i++;
      continue;
    }
    if (/^\s*>/.test(raw)) {
      flushPara();
      endList();
      const q = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        q.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      const am = q.length ? q[0].match(/^\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i) : null;
      const alert = am ? MD_ALERTS[am[1].toUpperCase()] : null;
      if (alert) q[0] = am[2];
      const qk = `${kp}q${k++}`;
      const inner = renderBlocks(q.join('\n'), ctx, qk, alert ? undefined : styles.mdQuoteText);
      const lastCh = inner.length ? String(inner[inner.length - 1].key).charAt(qk.length) : '';
      const trim = inner.length && lastCh !== 'l' && lastCh !== 'r' ? -16 : 0;
      out.push(
        <View key={qk} style={alert ? [styles.mdAlert, { borderColor: alert.line }] : styles.mdQuote}>
          {!!alert && (
            <View style={styles.mdAlertTitle}>
              <Ionicons name={alert.icon} size={16} color={alert.color} />
              <Text style={[styles.mdAlertTitleText, { color: alert.color }]}>{alert.label}</Text>
            </View>
          )}
          <View style={{ marginBottom: trim }}>{inner}</View>
        </View>
      );
      continue;
    }
    if (
      raw.includes('|') &&
      i + 1 < lines.length &&
      lines[i + 1].includes('|') &&
      /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(lines[i + 1])
    ) {
      flushPara();
      endList();
      const split = (l) => {
        let s = l.trim();
        if (s.startsWith('|')) s = s.slice(1);
        if (s.endsWith('|')) s = s.slice(0, -1);
        return s.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
      };
      const head = split(raw);
      const aligns = split(lines[i + 1]).map((s) => (/^:-+:$/.test(s) ? 'center' : /^-+:$/.test(s) ? 'right' : 'left'));
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(split(lines[i]));
        i++;
      }
      out.push(<MdTable key={`${kp}t${k++}`} head={head} rows={rows} aligns={aligns} ctx={ctx} />);
      continue;
    }
    const li = raw.match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
    if (li) {
      flushPara();
      const n = li[1].replace(/\t/g, '    ').length;
      while (indents.length && indents[indents.length - 1] > n) indents.pop();
      if (!indents.length || indents[indents.length - 1] < n) indents.push(n);
      const level = Math.min(indents.length - 1, 5);
      afterList = true;
      const ordered = /\d/.test(li[2]);
      const num = ordered ? li[2].replace(/[.)]/, '') : null;
      let body = li[3];
      i++;
      while (
        i < lines.length &&
        lines[i].trim() &&
        /^\s{2,}\S/.test(lines[i]) &&
        !/^\s*([-*+]|\d+[.)])\s+/.test(lines[i]) &&
        !/^\s*(```|~~~)/.test(lines[i])
      ) {
        body += ' ' + lines[i].trim();
        i++;
      }
      let task = null;
      const tm = body.match(/^\[( |x|X)\]\s+(.*)$/);
      if (tm) {
        task = tm[1] !== ' ';
        body = tm[2];
      }
      out.push(
        <View key={`${kp}l${k++}`} style={[styles.mdBullet, { paddingLeft: level * 32 }]}>
          <View style={styles.mdMarker}>
            {task !== null ? (
              <Ionicons name={task ? 'checkbox' : 'square-outline'} size={16} color={task ? '#1f6feb' : '#9198a1'} style={{ marginTop: 4 }} />
            ) : (
              <Text style={[styles.mdP, tstyle]}>{ordered ? `${num}.` : level === 0 ? '•' : level === 1 ? '◦' : '▪'}</Text>
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Inline text={body} ctx={ctx} textStyle={tstyle} />
          </View>
        </View>
      );
      continue;
    }
    if (!para.length) endList();
    para.push(raw);
    i++;
  }
  flushPara();
  return out;
}

function MiniMd({ text, ctx }) {
  const nodes = useMemo(() => {
    const segs = splitDetails(String(text || ''));
    return segs.map((s, idx) =>
      s.md !== undefined ? (
        <View key={`m${idx}`}>{renderBlocks(mapOutsideFences(s.md, htmlToMd), ctx, `m${idx}`)}</View>
      ) : (
        <MdDetails key={`d${idx}`} summary={s.summary} body={s.body} ctx={ctx} />
      )
    );
  }, [text, ctx]);
  return <View style={styles.mdRoot}>{nodes}</View>;
}

function FileImage({ uri }) {
  const [ratio, setRatio] = useState(null);
  useEffect(() => {
    let alive = true;
    Image.getSize(uri, (w, h) => alive && w && h && setRatio(w / h), () => {});
    return () => {
      alive = false;
    };
  }, [uri]);
  return (
    <View style={styles.fileImgBox}>
      {ratio ? (
        <Image source={{ uri }} resizeMode="contain" style={{ width: '100%', aspectRatio: ratio }} />
      ) : (
        <ActivityIndicator color={C.muted} style={{ margin: 24 }} />
      )}
    </View>
  );
}

const TR_CACHE = new Map();
const TR_BUSY = new Map();
const TRMD = new Map();
const TRMD_BUSY = new Map();
const TRMD_FAIL = new Set();
const TRMD_ERR = new Map();
const TR_LET = /[A-Za-z\u00C0-\u024F\u0370-\u1FFF\u3040-\uFFEF]/;
let trActive = 0;
let trLastStart = 0;
let trCooldownUntil = 0;
const trSleep = (ms) => new Promise((r) => setTimeout(r, ms));
const trQueue = [];
function trPump() {
  while (trActive < 3 && trQueue.length) {
    const j = trQueue.shift();
    trActive++;
    (async () => {
      const slot = Math.max(Date.now(), trLastStart + 200);
      trLastStart = slot;
      if (slot > Date.now()) await trSleep(slot - Date.now());
      return j.fn();
    })()
      .then(j.res, j.rej)
      .then(() => {
        trActive--;
        trPump();
      });
  }
}
const trRun = (fn) =>
  new Promise((res, rej) => {
    trQueue.push({ fn, res, rej });
    trPump();
  });

async function gtx(text, lang) {
  const base = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&dt=t&tl=${lang}`;
  const call = async (fn) => {
    let res;
    for (let i = 0; i < 4; i++) {
      const wait = trCooldownUntil - Date.now();
      if (wait > 0) await trSleep(wait);
      res = await fn();
      if (res.status !== 429) break;
      trCooldownUntil = Date.now() + 1500 * Math.pow(2, i);
    }
    if (!res.ok) throw new Error(String(res.status));
    return res;
  };
  try {
    let res;
    try {
      res = await call(() =>
        fetch(base, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body: `q=${encodeURIComponent(text)}`,
        })
      );
    } catch (e) {
      const url = `${base}&q=${encodeURIComponent(text)}`;
      if (url.length > 7500) throw e;
      res = await call(() => fetch(url));
    }
    const d = await res.json();
    const segs = (d[0] || []).filter(Boolean).map((x) => [x[0] || '', x[1] || '']);
    return { text: segs.map((x) => x[0]).join(''), src: d[2] || '', segs };
  } catch (e1) {
    const url2 = `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=${lang}&q=${encodeURIComponent(text)}`;
    if (url2.length > 7500) throw e1;
    try {
      const res = await call(() => fetch(url2));
      const d = await res.json();
      if (d && Array.isArray(d.sentences)) {
        const segs = d.sentences.map((x) => [(x && x.trans) || '', (x && x.orig) || '']);
        return { text: segs.map((x) => x[0]).join(''), src: d.src || '', segs };
      }
      throw new Error('bad_format');
    } catch (e2) {
      throw new Error(`${(e1 && e1.message) || e1} / ${(e2 && e2.message) || e2}`);
    }
  }
}

function alignSegs(lines, segs) {
  const n = lines.length;
  const starts = [];
  let pos = 0;
  lines.forEach((l) => {
    starts.push(pos);
    pos += l.length + 1;
  });
  const total = pos - 1;
  const out = lines.map(() => '');
  const cov = lines.map(() => 0);
  const bad = lines.map(() => false);
  let off = 0;
  for (let q = 0; q < segs.length; q++) {
    const orig = String(segs[q][1] || '');
    const tr = String(segs[q][0] || '');
    const lead = orig.match(/^\n*/)[0].length;
    const core = orig.slice(lead).replace(/\n+$/, '');
    const st = off + lead;
    const en = st + core.length;
    off += orig.length;
    if (!core.length) continue;
    let k = n - 1;
    while (k > 0 && starts[k] > st) k--;
    if (en <= starts[k] + lines[k].length) {
      out[k] += tr.replace(/\n+$/, '').replace(/\n/g, ' ');
      cov[k] += core.length;
    } else {
      let e = k;
      while (e < n - 1 && starts[e + 1] < en) e++;
      for (let i = k; i <= e; i++) bad[i] = true;
    }
  }
  if (off < total - 2 || off > total + 2) return lines.map(() => null);
  return lines.map((l, i) => (!bad[i] && cov[i] === l.length && out[i].trim() ? out[i].trim() : null));
}

async function translatePlain(text, lang) {
  if (!TR_LET.test(text)) return text;
  const r = await trRun(() => gtx(text.slice(0, 4000), lang));
  return !r.text || r.src === lang ? text : r.text;
}

function useTranslated(text) {
  useLang();
  const [, bump] = useState(0);
  const t = typeof text === 'string' ? text : '';
  const lang = CUR_LANG;
  const key = `${lang}\u0001${t}`;
  const hit = TR_CACHE.get(key);
  useEffect(() => {
    if (!t.trim() || TR_CACHE.has(key)) return undefined;
    let alive = true;
    let p = TR_BUSY.get(key);
    if (!p) {
      p = translatePlain(t, lang)
        .then((r) => {
          TR_CACHE.set(key, r);
        })
        .catch(() => {})
        .then(() => {
          TR_BUSY.delete(key);
        });
      TR_BUSY.set(key, p);
    }
    p.then(() => alive && bump((n) => n + 1));
    return () => {
      alive = false;
    };
  }, [key]);
  return hit === undefined ? t : hit;
}

function AText({ children, ...props }) {
  const s = typeof children === 'string' ? children : '';
  const dict = tr(s);
  const out = useTranslated(dict !== s ? '' : s);
  return <Text {...props}>{dict !== s ? dict : out}</Text>;
}

async function translateMd(text, lang) {
  const toks = [];
  const put = (s, k) => {
    toks.push({ s, k: k || 'x' });
    return `\u27E6${toks.length - 1}\u27E7`;
  };
  const g = String(text)
    .replace(/\r/g, '')
    .replace(/<!--[\s\S]*?-->/g, (m) => put(m))
    .replace(/<\/?[A-Za-z][^<>]*>/g, (m) => put(m));
  const lines = g.split('\n');
  const rows = [];
  const jobs = [];
  const heads = [];
  const addJob = (b) => {
    jobs.push(b);
    return { j: jobs.length - 1 };
  };
  const prep = (body) => {
    const b = body
      .replace(/!\[[^\]]*\]\([^)]*\)/g, (m) => put(m))
      .replace(/\[\^[^\]]+\]/g, (m) => put(m))
      .replace(/\[![A-Za-z]+\]/g, (m) => put(m))
      .replace(/`[^`\n]+`/g, (m) => put(m))
      .replace(/\[([^\]]*)\]\(([^)]*)\)/g, (m, a, u) => `${put('[', 'o')}${a}${put(`](${u})`, 'c')}`)
      .replace(/https?:\/\/[^\s)\]]+/g, (m) => put(m))
      .replace(/&[A-Za-z#0-9]+;/g, (m) => put(m))
      .replace(/:[a-z0-9_+-]+:/g, (m) => put(m));
    return TR_LET.test(b.replace(/\u27E6\d+\u27E7/g, '')) ? b : null;
  };
  const sepRe = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
  const refRe = /^\s*\[[^\]]+\]:\s+\S/;
  const preRe = /^(\s*(?:>\s*)*(?:(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?)?(?:#{1,6}\s+)?)([\s\S]*?)(\s*)$/;
  let fence = null;
  let prevBlank = true;
  let ind = false;
  lines.forEach((line) => {
    const fm = line.match(/^\s*(```+|~~~+)/);
    if (fence) {
      rows.push([line]);
      if (fm && fm[1][0] === fence[0] && fm[1].length >= fence.length) fence = null;
      prevBlank = false;
      return;
    }
    if (fm) {
      fence = fm[1];
      rows.push([line]);
      prevBlank = false;
      return;
    }
    if (!line.trim()) {
      rows.push([line]);
      prevBlank = true;
      return;
    }
    if (/^( {4}|\t)/.test(line) && (ind || (prevBlank && !/^\s*([-*+]|\d+[.)])\s/.test(line)))) {
      ind = true;
      rows.push([line]);
      prevBlank = false;
      return;
    }
    ind = false;
    prevBlank = false;
    if (sepRe.test(line) || refRe.test(line)) {
      rows.push([line]);
      return;
    }
    const t = line.trim();
    if (t.length > 2 && t.includes('|') && (t.startsWith('|') || t.endsWith('|'))) {
      const safe = line.replace(/\\\|/g, (m) => put(m));
      const row = [];
      safe.split('|').forEach((c, ci) => {
        if (ci > 0) row.push('|');
        const m = c.match(/^(\s*)([\s\S]*?)(\s*)$/);
        const b = m[2] ? prep(m[2]) : null;
        if (b === null) row.push(c);
        else row.push(m[1], addJob(b), m[3]);
      });
      rows.push(row);
      return;
    }
    const m = line.match(preRe);
    const b = prep(m[2]);
    if (b === null) {
      rows.push([line]);
      return;
    }
    const ref = addJob(b);
    if (m[1].indexOf('#') !== -1) heads.push({ j: ref.j, orig: b });
    rows.push([m[1], ref, m[3]]);
  });

  const res = new Array(jobs.length).fill(null);
  const chunks = [];
  let cur = [];
  let len = 0;
  jobs.forEach((b, idx) => {
    if (len + b.length > 3000 && cur.length) {
      chunks.push(cur);
      cur = [];
      len = 0;
    }
    cur.push(idx);
    len += b.length + 1;
  });
  if (cur.length) chunks.push(cur);
  let failedReq = 0;
  let lastErr = '';
  await Promise.all(
    chunks.map(async (ids) => {
      try {
        const texts = ids.map((i) => jobs[i]);
        const r = await trRun(() => gtx(texts.join('\n'), lang));
        if (r.src === lang) return;
        const parts = r.text.split('\n');
        if (parts.length === ids.length) {
          ids.forEach((id, k) => {
            res[id] = parts[k];
          });
          return;
        }
        const al = alignSegs(texts, r.segs || []);
        ids.forEach((id, k) => {
          if (al[k] != null) res[id] = al[k];
        });
      } catch (e) {
        failedReq++;
        lastErr = String((e && e.message) || e);
      }
    })
  );
  if (jobs.length && failedReq > 0 && res.every((x) => x == null)) throw new Error(lastErr || 'translate_failed');
  const idsOf = (s) => (s.match(/\u27E6\s*\d+\s*\u27E7/g) || []).map((x) => x.replace(/\D/g, '')).sort().join(',');
  const fix = (s) => s.replace(/\*\*\s*([^*]+?)\s*\*\*/g, '**$1**').replace(/~~\s*([^~]+?)\s*~~/g, '~~$1~~').trim();
  const finalJob = jobs.map((b, i) => (res[i] != null && idsOf(res[i]) === idsOf(b) ? fix(res[i]) : b));
  const restore = (s) =>
    s.replace(/(\s*)\u27E6\s*(\d+)\s*\u27E7(\s*)/g, (mm, a, n, b2) => {
      const tk = toks[+n];
      if (!tk) return mm;
      return tk.k === 'o' ? a + tk.s : tk.k === 'c' ? tk.s + b2 : a + tk.s + b2;
    });
  const outText = rows
    .map((row) => restore(row.map((p) => (typeof p === 'string' ? p : finalJob[p.j])).join('')))
    .join('\n');
  return { text: outText, heads: heads.map((h) => [restore(h.orig), restore(finalJob[h.j])]) };
}

const strHash = (s) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
};

function useTranslatedMd(text) {
  useLang();
  const [, bump] = useState(0);
  const [retryN, setRetryN] = useState(0);
  const t = typeof text === 'string' ? text : '';
  const lang = CUR_LANG;
  const key = `${lang}|${t.length}|${strHash(t)}`;
  const hit = TRMD.get(key);
  useEffect(() => {
    if (!t.trim() || TRMD.has(key)) return undefined;
    let alive = true;
    let p = TRMD_BUSY.get(key);
    if (!p) {
      p = translateMd(t, lang)
        .then((r) => {
          TRMD.set(key, r);
        })
        .catch((e) => {
          TRMD_FAIL.add(key);
          TRMD_ERR.set(key, String((e && e.message) || e).slice(0, 80));
        })
        .then(() => {
          TRMD_BUSY.delete(key);
        });
      TRMD_BUSY.set(key, p);
    }
    p.then(() => alive && bump((n) => n + 1));
    return () => {
      alive = false;
    };
  }, [key, retryN]);
  const alias = useMemo(() => {
    const m = new Map();
    if (hit)
      hit.heads.forEach(([o, n]) => {
        const a = mdSlug(n);
        const b = mdSlug(o);
        if (a && b && a !== b) m.set(a, b);
      });
    return m;
  }, [hit]);
  const failed = !hit && !!t.trim() && TRMD_FAIL.has(key);
  const retry = () => {
    TRMD_FAIL.delete(key);
    TRMD_BUSY.delete(key);
    setRetryN((n) => n + 1);
  };
  return { text: hit ? hit.text : t, alias, busy: !hit && !!t.trim() && !failed, failed, retry, err: TRMD_ERR.get(key) || '' };
}

const mdSlug = (t) =>
  String(t || '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[*`~]/g, '')
    .toLowerCase()
    .replace(/[\uD800-\uDFFF\u2000-\u2BFF\uFE0F]/g, '')
    .replace(/[^\w\s\-\u00C0-\uFFFF]/g, '')
    .replace(/\s/g, '-');

function GhReadme({ text, ctx, scrollRef }) {
  const anchors = useMemo(() => new Map(), [text]);
  const jumpRef = useRef(null);
  jumpRef.current = (raw) => {
    let id = String(raw || '');
    try {
      id = decodeURIComponent(id);
    } catch (e) {}
    id = id.toLowerCase().replace(/^user-content-/, '');
    const target = anchors.get(id);
    const sc = scrollRef && scrollRef.current;
    if (!target || !sc) return;
    try {
      const inner = sc.getInnerViewRef ? sc.getInnerViewRef() : sc.getInnerViewNode && sc.getInnerViewNode();
      if (inner) target.measureLayout(inner, (_x, top) => sc.scrollTo({ y: Math.max(0, top - 8), animated: true }), () => {});
    } catch (e) {}
  };
  const rctx = useMemo(
    () => ({
      ...ctx,
      anchors,
      onLink: (href) => {
        const h = String(href || '').trim();
        if (h.startsWith('#')) jumpRef.current(h.slice(1));
        else ctx.onLink(href);
      },
    }),
    [ctx, anchors]
  );
  return (
    <View collapsable={false} style={styles.ghMd}>
      <MiniMd text={text} ctx={rctx} />
    </View>
  );
}

function RelBadges({ r, latest }) {
  return (
    <>
      {latest && (
        <View style={[styles.relBadge, { borderColor: '#4ade80' }]}>
          <Text style={[styles.relBadgeText, { color: '#4ade80' }]}>{tr('Legújabb')}</Text>
        </View>
      )}
      {!!r.prerelease && (
        <View style={[styles.relBadge, { borderColor: '#ffb74d' }]}>
          <Text style={[styles.relBadgeText, { color: '#ffb74d' }]}>{tr('Előzetes')}</Text>
        </View>
      )}
      {!!r.draft && (
        <View style={styles.relBadge}>
          <Text style={styles.relBadgeText}>{tr('Piszkozat')}</Text>
        </View>
      )}
    </>
  );
}

const relMetaText = (r) =>
  [r.tag_name, fmtDate(r.published_at || r.created_at), r.author && r.author.login].filter(Boolean).join('  ·  ');

const relDownloads = (r) => (r.assets || []).reduce((s, a) => s + (a.download_count || 0), 0);

function ReleaseRow({ r, latest, first, open, onPress }) {
  return (
    <Btn style={[styles.relRow, !first && styles.relRowTop]} onPress={onPress}>
      <View style={{ flex: 1 }}>
        <View style={styles.relNameRow}>
          <Text style={styles.relName} numberOfLines={2}>{r.name || r.tag_name}</Text>
          <RelBadges r={r} latest={latest} />
        </View>
        <View style={styles.relMetaRow}>
          <Text style={[styles.relMeta, { marginTop: 0, flexShrink: 1 }]} numberOfLines={1}>{relMetaText(r)}</Text>
          <View style={styles.relDl}>
            <Ionicons name="download-outline" size={13} color={C.muted} />
            <Text style={styles.relDlText}>{fmt(relDownloads(r))}</Text>
          </View>
        </View>
      </View>
      <Ionicons name={open ? 'chevron-down' : 'chevron-forward'} size={16} color={C.muted} />
    </Btn>
  );
}

function ReleasesBox({ releases, latest, onAll, onOpen }) {
  const cur = latest || releases[0];
  return (
    <View style={styles.relBox}>
      <Btn style={styles.relHead} onPress={onAll}>
        <Ionicons name="pricetag-outline" size={17} color={ic('pricetag-outline')} />
        <Text style={styles.relTitle}>{tr('Kiadások')}</Text>
        <View style={styles.relCount}>
          <Text style={styles.relCountText}>{releases.length}</Text>
        </View>
        <View style={{ flex: 1 }} />
        <Ionicons name="chevron-forward" size={16} color={C.muted} />
      </Btn>
      {!!cur && <ReleaseRow r={cur} latest={!!latest && latest.id === cur.id} first={false} onPress={() => onOpen(cur.id)} />}
    </View>
  );
}

function ReleaseDetail({ r, latest, repoUrl, ctx, hideHead, onEdit }) {
  const assets = r.assets || [];
  const tag = encPath(r.tag_name || '');
  const row = (key, icon, label, size, url) => (
    <Btn key={key} style={styles.relAsset} onPress={() => openExternal(url)}>
      <Ionicons name={icon} size={18} color={ic(icon)} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.relAssetName, { flex: 0 }]}>{label}</Text>
        {!!size && <Text style={[styles.relAssetSize, { maxWidth: '100%', marginTop: 3 }]}>{size}</Text>}
      </View>
      <Ionicons name="download-outline" size={17} color={ic('download-outline')} />
    </Btn>
  );
  return (
    <View style={{ padding: 14 }}>
      {!!onEdit && (
        <Btn style={styles.relEditBtn} onPress={onEdit}>
          <Ionicons name="create-outline" size={16} color={ic('create-outline')} />
          <Text style={styles.relEditText}>{tr('Kiadás szerkesztése')}</Text>
        </Btn>
      )}
      {!hideHead && (
        <View>
          <View style={styles.relNameRow}>
            <Text style={styles.relName}>{r.name || r.tag_name}</Text>
            <RelBadges r={r} latest={latest} />
          </View>
          <Text style={styles.relMeta}>{relMetaText(r)}</Text>
        </View>
      )}
      {!!(r.body && r.body.trim()) && (
        <View style={styles.relNotes}>
          <MiniMd text={String(r.body || '').slice(0, 20000)} ctx={ctx} />
        </View>
      )}
      <Text style={styles.relFiles}>{tr('Fájlok')}</Text>
      <View style={styles.relAssets}>
        {assets.map((a) =>
          row(
            `a${a.id}`,
            'cube-outline',
            a.name,
            [fmtSize(a.size || 0), fmtDate(a.updated_at), `${a.download_count || 0} letöltés`].filter(Boolean).join('  ·  '),
            a.browser_download_url
          )
        )}
        {!r.draft && !!r.tag_name && row('zip', 'document-outline', tr('Forráskód (zip)'), '', `${repoUrl}/archive/refs/tags/${tag}.zip`)}
        {!r.draft && !!r.tag_name && row('tar', 'document-outline', tr('Forráskód (tar.gz)'), '', `${repoUrl}/archive/refs/tags/${tag}.tar.gz`)}
      </View>
    </View>
  );
}

const MeContext = React.createContext('');
const useMe = () => React.useContext(MeContext);
const T2 = (hu, en) => (CUR_LANG === 'en' ? en : hu);

const agoStr = (iso) => {
  const t = iso ? new Date(iso).getTime() : NaN;
  if (isNaN(t)) return '';
  const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (s < 60) return 'most';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} perce`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} órája`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} napja`;
  if (d < 30) return `${Math.floor(d / 7)} hete`;
  if (d < 365) return `${Math.floor(d / 30)} hónapja`;
  return `${Math.floor(d / 365)} éve`;
};

const REACTIONS = [
  { k: '+1', e: '👍' },
  { k: '-1', e: '👎' },
  { k: 'laugh', e: '😄' },
  { k: 'hooray', e: '🎉' },
  { k: 'confused', e: '😕' },
  { k: 'heart', e: '❤️' },
  { k: 'rocket', e: '🚀' },
  { k: 'eyes', e: '👀' },
];
const ASSOC = {
  OWNER: 'Tulajdonos',
  MEMBER: 'Tag',
  COLLABORATOR: 'Közreműködő',
  CONTRIBUTOR: 'Hozzájáruló',
};

async function ghGetAll(path, token, maxPages) {
  const out = [];
  const max = maxPages || 5;
  for (let p = 1; p <= max; p++) {
    const sep = path.includes('?') ? '&' : '?';
    const page = await ghGet(`${path}${sep}per_page=100&page=${p}`, token);
    if (!Array.isArray(page)) break;
    out.push(...page);
    if (page.length < 100) break;
  }
  return out;
}

const writeErr = (e) =>
  e && e.status === 401
    ? 'Lejárt a bejelentkezés.'
    : e && e.status === 403
    ? 'Nincs jogod ehhez (vagy a belépési token nem engedi).'
    : e && e.status === 404
    ? 'Nem található, vagy nincs jogod hozzá.'
    : e && e.status === 410
    ? 'Ebben a repóban ki van kapcsolva az issues.'
    : e && e.status === 422
    ? 'A GitHub elutasította a kérést.'
    : e && e.status === 405
    ? 'Ez most nem lehetséges.'
    : e && e.status === 409
    ? 'Közben megváltozott. Frissítsd az oldalt.'
    : 'Nem sikerült. Ellenőrizd az internetkapcsolatot.';
const withDetail = (e) => `${tr(writeErr(e))}${e && e.detail ? ` (${e.detail})` : ''}`;

const apiToHtml = (u, repoHtml) => {
  if (!u) return repoHtml || null;
  return String(u)
    .replace('https://api.github.com/repos/', 'https://github.com/')
    .replace('/pulls/', '/pull/')
    .replace('/commits/', '/commit/');
};

function threadState(issue, pr) {
  const isPr = !!(issue && issue.pull_request);
  if (isPr) {
    const merged = (pr && pr.merged) || !!(issue.pull_request && issue.pull_request.merged_at);
    if (merged) return { key: 'merged', label: 'Egyesítve', color: '#b388ff', icon: 'git-merge-outline' };
    if (issue.state === 'closed') return { key: 'closed', label: 'Lezárva', color: '#ff6b6b', icon: 'git-pull-request-outline' };
    if (pr && pr.draft) return { key: 'draft', label: 'Piszkozat', color: '#8a8a8a', icon: 'git-pull-request-outline' };
    return { key: 'open', label: 'Nyitott', color: '#4ade80', icon: 'git-pull-request-outline' };
  }
  if (issue.state === 'closed') {
    const np = issue.state_reason === 'not_planned';
    return { key: 'closed', label: np ? 'Nem tervezett' : 'Lezárva', color: np ? '#8a8a8a' : '#b388ff', icon: 'checkmark-circle-outline' };
  }
  return { key: 'open', label: 'Nyitott', color: '#4ade80', icon: 'alert-circle-outline' };
}

function UserDot({ user, size }) {
  const s = size || 28;
  const login = (user && user.login) || '?';
  return user && user.avatar_url ? (
    <Image source={{ uri: user.avatar_url }} style={{ width: s, height: s, borderRadius: s / 2, backgroundColor: C.gray }} />
  ) : (
    <View style={[styles.ownerAvatar, { width: s, height: s, borderRadius: s / 2, marginRight: 0 }]}>
      <Text style={styles.ownerAvatarText}>{login[0].toUpperCase()}</Text>
    </View>
  );
}

function TMd({ text, ctx }) {
  const tm = useTranslatedMd(String(text || '').slice(0, 30000));
  return (
    <View>
      {tm.busy && <Text style={styles.trNote}>{tr('Fordítás…')}</Text>}
      {tm.failed && (
        <Btn onPress={tm.retry}>
          <Text style={styles.trNote}>{tr('A fordítás nem sikerült. Érintsd meg az újrapróbáláshoz.')}{tm.err ? ` (${tm.err})` : ''}</Text>
        </Btn>
      )}
      <MiniMd text={tm.text} ctx={ctx} />
    </View>
  );
}

function useTextHistory(text, setText) {
  const s = useRef(null);
  if (!s.current) s.current = { past: [], last: text, base: text, skip: false, t: 0 };
  const [, bump] = useState(0);
  useEffect(() => {
    const h = s.current;
    if (text === h.last) return;
    if (h.skip) {
      h.skip = false;
      h.last = text;
      bump((n) => n + 1);
      return;
    }
    const now = Date.now();
    if (!h.past.length || now - h.t > 700) {
      h.past.push(h.last);
      if (h.past.length > 300) h.past.shift();
    }
    h.last = text;
    h.t = now;
    bump((n) => n + 1);
  }, [text]);
  const h = s.current;
  return {
    canUndo: h.past.length > 0 && h.past[h.past.length - 1] !== undefined,
    canRevert: text !== h.base,
    mark: () => {
      s.current.t = 0;
    },
    reset: (v) => {
      Object.assign(s.current, { past: [], last: v, base: v, skip: false, t: 0 });
      bump((n) => n + 1);
    },
    undo: () => {
      const c = s.current;
      let prev;
      while (c.past.length) {
        prev = c.past.pop();
        if (prev !== c.last) break;
        prev = undefined;
      }
      if (prev === undefined) {
        bump((n) => n + 1);
        return;
      }
      c.skip = true;
      c.t = 0;
      setText(prev);
      bump((n) => n + 1);
    },
    revertAll: () => {
      const c = s.current;
      if (c.last === c.base) return;
      if (c.past[c.past.length - 1] !== c.last) c.past.push(c.last);
      c.skip = true;
      c.t = 0;
      setText(c.base);
      bump((n) => n + 1);
    },
  };
}

function HistoryBtns({ h }) {
  if (!h) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <Btn
        style={[styles.roundBtn, !h.canUndo && { opacity: 0.35 }]}
        onPress={h.canUndo ? h.undo : undefined}
        accessibilityLabel={tr('Visszavonás')}
      >
        <Ionicons name="arrow-undo-outline" size={19} color={ic('arrow-undo-outline')} />
      </Btn>
      <Btn
        style={[styles.roundBtn, !h.canRevert && { opacity: 0.35 }]}
        onPress={h.canRevert ? h.revertAll : undefined}
        accessibilityLabel={tr('Módosítások visszavonása')}
      >
        <Ionicons name="refresh-outline" size={19} color={ic('refresh-outline')} />
      </Btn>
    </View>
  );
}

function useMdEditor(initial) {
  const [text, setText] = useState(initial || '');
  const [sel, setSel] = useState({ start: 0, end: 0 });
  const [forceSel, setForceSel] = useState(null);
  const ref = useRef(null);
  const alive = useRef(true);
  const hist = useTextHistory(text, setText);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const fmt = (k) => {
    hist.mark();
    const r = applyMdFormat(text, sel, k);
    setText(r.text);
    setSel({ start: r.start, end: r.end });
    setForceSel({ start: r.start, end: r.end });
    setTimeout(() => alive.current && setForceSel(null), 200);
    if (ref.current && ref.current.focus) ref.current.focus();
  };
  return { text, setText, sel, setSel, forceSel, fmt, ref, hist };
}

function MdEditor({ ed, placeholder, minHeight, ctx, autoFocus }) {
  const [mode, setMode] = useState('write');
  const mh = minHeight || 140;
  return (
    <View>
      <View style={styles.mdTabRow}>
        <Btn style={[styles.seg, mode === 'write' && styles.segOn]} onPress={() => setMode('write')}>
          <Text style={styles.segText}>{tr('Írás')}</Text>
        </Btn>
        <Btn
          style={[styles.seg, mode === 'preview' && styles.segOn]}
          onPress={() => {
            ed.setSel({ start: ed.text.length, end: ed.text.length });
            setMode('preview');
          }}
        >
          <Text style={styles.segText}>{tr('Előnézet')}</Text>
        </Btn>
      </View>
      {mode === 'write' ? (
        <View>
          <MdToolbar onFmt={ed.fmt} />
          <TextInput
            ref={ed.ref}
            style={[styles.editInput, { minHeight: mh, marginTop: 6 }]}
            value={ed.text}
            onChangeText={ed.setText}
            selection={ed.forceSel || undefined}
            onSelectionChange={(e) => ed.setSel(e.nativeEvent.selection)}
            placeholder={placeholder ? tr(placeholder) : undefined}
            placeholderTextColor={C.dim}
            multiline
            scrollEnabled={false}
            textAlignVertical="top"
            autoFocus={!!autoFocus}
          />
        </View>
      ) : (
        <View style={[styles.relNotes, { minHeight: mh, marginTop: 6 }]}>
          {ed.text.trim() ? <MiniMd text={ed.text} ctx={ctx} /> : <Text style={styles.repoNote}>{tr('Nincs mit előnézni.')}</Text>}
        </View>
      )}
    </View>
  );
}

function FormShell({ overline, title, onClose, children, headerRight }) {
  const drag = useSheetDrag(onClose);
  return (
    <Modal animationType="slide" transparent onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={{ flex: 1, transform: [{ translateY: drag.y }] }}>
      <View style={styles.repoWrap}>
        <View style={styles.repoHead} {...drag.pan.panHandlers}>
          <Btn style={styles.roundBtn} onPress={onClose}>
            <Ionicons name="close" size={21} color={ic('close')} />
          </Btn>
          <View style={{ flex: 1 }}>
            <Text style={styles.repoOver} numberOfLines={1}>{overline}</Text>
            <Text style={styles.repoTitle} numberOfLines={1}>{tr(title)}</Text>
          </View>
          {headerRight}
        </View>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.repoBody} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
      </Animated.View>
    </Modal>
  );
}

function Reactions({ base, reactions, token, canReact }) {
  const me = useMe();
  const [counts, setCounts] = useState(() => {
    const o = {};
    REACTIONS.forEach((r) => {
      o[r.k] = (reactions && reactions[r.k]) || 0;
    });
    return o;
  });
  const [mine, setMine] = useState({});
  const [pick, setPick] = useState(false);
  const [busy, setBusy] = useState(false);

  const toggle = async (k) => {
    if (busy || !token) return;
    setBusy(true);
    setPick(false);
    try {
      let rid = null;
      if (mine[k] === undefined || mine[k]) {
        const list = await ghGetAll(`${base}/reactions?content=${encodeURIComponent(k)}`, token, 3);
        const m = list.find((x) => x.user && x.user.login === me);
        rid = m ? m.id : null;
      }
      if (rid) {
        await ghDelete(`${base}/reactions/${rid}`, token);
        setCounts((c) => ({ ...c, [k]: Math.max(0, c[k] - 1) }));
        setMine((m) => ({ ...m, [k]: false }));
      } else {
        await ghSend('POST', `${base}/reactions`, token, { content: k });
        setCounts((c) => ({ ...c, [k]: c[k] + 1 }));
        setMine((m) => ({ ...m, [k]: true }));
      }
    } catch (e) {}
    setBusy(false);
  };

  const shown = REACTIONS.filter((r) => counts[r.k] > 0);
  if (!shown.length && !canReact) return null;
  return (
    <View style={styles.rxWrap}>
      {shown.map((r) => (
        <Btn key={r.k} style={[styles.rxPill, mine[r.k] && styles.rxPillOn]} onPress={() => toggle(r.k)}>
          <Text style={styles.rxEmoji}>{r.e}</Text>
          <Text style={styles.rxCount}>{counts[r.k]}</Text>
        </Btn>
      ))}
      {canReact && (
        <Btn style={styles.rxAdd} onPress={() => setPick(!pick)}>
          <Ionicons name="happy-outline" size={17} color={C.muted} />
        </Btn>
      )}
      {pick &&
        REACTIONS.map((r) => (
          <Btn key={`p${r.k}`} style={styles.rxPick} onPress={() => toggle(r.k)}>
            <Text style={styles.rxEmoji}>{r.e}</Text>
          </Btn>
        ))}
    </View>
  );
}

function CommentCard({ c, issueAuthor, ctx, token, reactBase, onMenu, headline, tint, onLayout }) {
  const assoc = ASSOC[c.assoc];
  const isAuthor = !!(issueAuthor && c.user && c.user.login === issueAuthor);
  return (
    <View style={[styles.thCard, tint && { borderColor: tint }]} onLayout={onLayout}>
      <View style={styles.thCardHead}>
        <UserDot user={c.user} size={28} />
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={styles.thLogin} numberOfLines={1}>
            {(c.user && c.user.login) || 'ghost'}
            {!!headline && <Text style={styles.thHeadline}> {headline}</Text>}
          </Text>
          <Text style={styles.thMeta} numberOfLines={1}>
            {tr(agoStr(c.created_at))}
            {c.updated_at && c.created_at && c.updated_at !== c.created_at && c.kind !== 'review' ? `  ·  ${tr('szerkesztve')}` : ''}
          </Text>
        </View>
        {isAuthor && (
          <View style={styles.thTag}>
            <Text style={styles.thTagText}>{tr('Szerző')}</Text>
          </View>
        )}
        {!!assoc && !isAuthor && (
          <View style={styles.thTag}>
            <Text style={styles.thTagText}>{tr(assoc)}</Text>
          </View>
        )}
        {!!onMenu && (
          <Btn style={styles.miniBtn} onPress={() => onMenu(c)}>
            <Ionicons name="ellipsis-horizontal" size={16} color={C.muted} />
          </Btn>
        )}
      </View>
      {!!c.path && (
        <View style={styles.thPath}>
          <Text style={styles.thPathText} numberOfLines={1}>{c.path}</Text>
        </View>
      )}
      {!!c.hunk && (
        <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false} style={styles.thHunk}>
          <View>
            {String(c.hunk)
              .split('\n')
              .slice(-5)
              .map((l, i) => (
                <Text key={i} style={[styles.diffLine, l[0] === '+' && styles.diffAdd, l[0] === '-' && styles.diffDel, l.startsWith('@@') && styles.diffHunk]}>
                  {l || ' '}
                </Text>
              ))}
          </View>
        </ScrollView>
      )}
      <View style={styles.thBody}>
        {c.body && c.body.trim() ? <TMd text={c.body} ctx={ctx} /> : <Text style={styles.thEmpty}>{tr('Nincs leírás megadva.')}</Text>}
      </View>
      {!!reactBase && <Reactions base={reactBase} reactions={c.reactions} token={token} canReact={!!token} />}
    </View>
  );
}

function EventRow({ icon, color, time, onPress, children }) {
  const inner = (
    <>
      <View style={[styles.evDot, { borderColor: color }]}>
        <Ionicons name={icon} size={12} color={color} />
      </View>
      <Text style={styles.evText} numberOfLines={3}>{children}</Text>
      {!!time && <Text style={styles.evTime}>{tr(time)}</Text>}
    </>
  );
  return onPress ? (
    <Btn style={styles.evRow} onPress={onPress}>{inner}</Btn>
  ) : (
    <View style={styles.evRow}>{inner}</View>
  );
}

function PatchView({ patch }) {
  const lines = String(patch).split('\n');
  const cut = lines.length > 500;
  const shown = cut ? lines.slice(0, 500) : lines;
  return (
    <View>
      <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false}>
        <View>
          {shown.map((l, i) => (
            <Text key={i} style={[styles.diffLine, l[0] === '+' && styles.diffAdd, l[0] === '-' && styles.diffDel, l.startsWith('@@') && styles.diffHunk]}>
              {l || ' '}
            </Text>
          ))}
        </View>
      </ScrollView>
      {cut && <Text style={styles.repoNote}>{tr('A diff eleje látszik.')}</Text>}
    </View>
  );
}

function ThreadComposer({ kind, owner, name, token, info, canPush, ctx, onClose, onDone }) {
  const isPr = kind === 'pr';
  const me = useMe();
  const base = `/repos/${owner}/${name}`;
  const ed = useMdEditor('');
  const setBody = ed.setText;
  const [title, setTitle] = useState('');
  const touched = useRef(false);
  const [branches, setBranches] = useState([]);
  const [labelList, setLabelList] = useState([]);
  const [selL, setSelL] = useState(() => new Set());
  const [assignMe, setAssignMe] = useState(false);
  const defBranch = (info && info.default_branch) || '';
  const [baseB, setBaseB] = useState(defBranch);
  const [head, setHead] = useState('');
  const [draft, setDraft] = useState(false);
  const [cmp, setCmp] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    if (!baseB && defBranch) setBaseB(defBranch);
  }, [defBranch, baseB]);

  useEffect(() => {
    if (isPr) {
      ghGetAll(`${base}/branches`, token, 3)
        .then((l) => alive.current && setBranches(l.map((b) => b.name)))
        .catch(() => {});
    } else if (canPush) {
      ghGetAll(`${base}/labels`, token, 3)
        .then((l) => alive.current && setLabelList(l))
        .catch(() => {});
    }
  }, [isPr, canPush, base, token]);

  useEffect(() => {
    if (!isPr || !baseB || !head.trim()) {
      setCmp(null);
      return undefined;
    }
    let off = false;
    setCmp({ loading: true });
    const t = setTimeout(async () => {
      try {
        const d = await ghGet(`${base}/compare/${encPath(baseB)}...${encPath(head.trim())}`, token);
        if (off) return;
        const files = d.files || [];
        setCmp({
          commits: d.total_commits != null ? d.total_commits : (d.commits || []).length,
          files: files.length,
          add: files.reduce((s, f) => s + (f.additions || 0), 0),
          del: files.reduce((s, f) => s + (f.deletions || 0), 0),
        });
        if (!touched.current) {
          const cs = d.commits || [];
          if (cs.length === 1) {
            const lines = String((cs[0].commit && cs[0].commit.message) || '').split('\n');
            setTitle(lines[0]);
            const rest = lines.slice(1).join('\n').trim();
            if (rest) setBody(rest);
          } else {
            const h = head.trim().split(':').pop().replace(/[-_]+/g, ' ').trim();
            setTitle(h ? h[0].toUpperCase() + h.slice(1) : '');
          }
        }
      } catch (e) {
        if (!off) setCmp({ error: true });
      }
    }, 450);
    return () => {
      off = true;
      clearTimeout(t);
    };
  }, [isPr, baseB, head, base, token, setBody]);

  const dirty = !!title.trim() || !!ed.text.trim();
  const close = () => {
    if (!dirty || busy) {
      onClose();
      return;
    }
    appAlert(tr('Elveted a piszkozatot?'), tr('A nem mentett változtatások elvesznek.'), [
      { text: tr('Mégse'), style: 'cancel' },
      { text: tr('Elvetés'), style: 'destructive', onPress: onClose },
    ]);
  };

  const create = async () => {
    if (busy) return;
    const t = title.trim();
    if (!t) {
      setErr('Adj meg egy címet.');
      return;
    }
    if (isPr && !head.trim()) {
      setErr('Válaszd ki a forrás ágat.');
      return;
    }
    setErr('');
    setBusy(true);
    try {
      let res;
      if (isPr) {
        res = await ghSend('POST', `${base}/pulls`, token, {
          title: t,
          head: head.trim(),
          base: baseB,
          body: ed.text,
          draft,
          maintainer_can_modify: true,
        });
      } else {
        res = await ghSend('POST', `${base}/issues`, token, {
          title: t,
          body: ed.text,
          ...(selL.size ? { labels: Array.from(selL) } : {}),
          ...(assignMe && me ? { assignees: [me] } : {}),
        });
      }
      onDone(res);
    } catch (e) {
      if (alive.current) {
        setErr(withDetail(e));
        setBusy(false);
      }
    }
  };

  const chipsRow = (list, value, onPick) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingBottom: 4 }} style={{ flexGrow: 0, marginBottom: 8 }}>
      {list.map((b) => (
        <Btn key={b} style={[styles.seg, value === b && styles.segOn]} onPress={() => onPick(b)}>
          <Text style={styles.segText}>{b}</Text>
        </Btn>
      ))}
    </ScrollView>
  );

  return (
    <FormShell overline={`${owner}/${name}`} title={isPr ? 'Új pull request' : 'Új issue'} onClose={close} headerRight={<HistoryBtns h={ed.hist} />}>
      {isPr && (
        <View>
          <Text style={styles.editLabel}>{tr('Cél ág (base)')}</Text>
          {chipsRow(branches.length ? branches : baseB ? [baseB] : [], baseB, setBaseB)}
          <Text style={[styles.editLabel, { marginTop: 8 }]}>{tr('Forrás ág (compare)')}</Text>
          {canPush ? (
            chipsRow(branches.filter((b) => b !== baseB), head, setHead)
          ) : (
            <View>
              <TextInput
                style={styles.commitInput}
                value={head}
                onChangeText={setHead}
                placeholder={tr('felhasználó:ág-neve')}
                placeholderTextColor={C.dim}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
              />
              <Text style={styles.cmpHint}>{tr('Forkból nyitsz pull requestet: add meg felhasználónév:ág formában.')}</Text>
            </View>
          )}
          {!!cmp && (
            <View style={styles.thBox}>
              {cmp.loading ? (
                <ActivityIndicator size="small" color={C.muted} />
              ) : cmp.error ? (
                <Text style={styles.thBoxText}>{tr('Nem hasonlítható össze a két ág (nem létező ág?).')}</Text>
              ) : cmp.commits === 0 ? (
                <Text style={styles.thBoxText}>{tr('Nincs mit egyesíteni: a két ág megegyezik.')}</Text>
              ) : (
                <Text style={styles.thBoxText}>
                  {`${cmp.commits} commit  ·  ${cmp.files} ${tr('fájl')}  ·  +${cmp.add} −${cmp.del}`}
                </Text>
              )}
            </View>
          )}
        </View>
      )}

      <Text style={[styles.editLabel, { marginTop: 12 }]}>{tr('Cím')}</Text>
      <TextInput
        style={styles.commitInput}
        value={title}
        onChangeText={(v) => {
          touched.current = true;
          setTitle(v);
        }}
        placeholder={tr('Cím')}
        placeholderTextColor={C.dim}
        autoFocus={!isPr}
      />

      <Text style={styles.editLabel}>{tr('Leírás')}</Text>
      <MdEditor ed={ed} ctx={ctx} minHeight={180} placeholder={isPr ? 'Mit változtat ez a pull request?' : 'Írd le a problémát vagy az ötletet…'} />

      {!isPr && canPush && labelList.length > 0 && (
        <View>
          <Text style={[styles.editLabel, { marginTop: 14 }]}>{tr('Címkék')}</Text>
          <View style={styles.cmpChips}>
            {labelList.map((l) => {
              const on = selL.has(l.name);
              return (
                <Btn
                  key={l.id}
                  style={[styles.seg, on && styles.segOn]}
                  onPress={() =>
                    setSelL((s) => {
                      const n = new Set(s);
                      if (n.has(l.name)) n.delete(l.name);
                      else n.add(l.name);
                      return n;
                    })
                  }
                >
                  <View style={styles.rowCenter}>
                    <View style={[styles.thLabelDot, { backgroundColor: `#${l.color || '888888'}` }]} />
                    <Text style={styles.segText}>{l.name}</Text>
                  </View>
                </Btn>
              );
            })}
          </View>
        </View>
      )}

      {!isPr && canPush && !!me && (
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>{tr('Hozzám rendelem')}</Text>
          <FluidSwitch value={assignMe} onValueChange={setAssignMe} trackColor={{ false: C.grayHi, true: '#4ade80' }} thumbColor={C.text} />
        </View>
      )}
      {isPr && (
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>{tr('Piszkozat pull request')}</Text>
          <FluidSwitch value={draft} onValueChange={setDraft} trackColor={{ false: C.grayHi, true: '#4ade80' }} thumbColor={C.text} />
        </View>
      )}

      {!!err && <Text style={styles.formError}>{tr(err)}</Text>}
      <Btn style={[styles.cmpGreen, { marginTop: 20 }, busy && { opacity: 0.6 }]} onPress={create}>
        {busy ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Text style={styles.cmpGreenText}>{tr(isPr ? 'Pull request létrehozása' : 'Issue létrehozása')}</Text>
        )}
      </Btn>
    </FormShell>
  );
}

function ThreadEditor({ cfg, owner, name, number, token, issue, isPr, canToggle, ctx, onClose, onDone }) {
  const me = useMe();
  const mode = cfg.mode;
  const base = `/repos/${owner}/${name}`;
  const initialText =
    mode === 'edit' ? (cfg.target && cfg.target.body) || '' : mode === 'edit-issue' ? issue.body || '' : cfg.initial || '';
  const initialTitle = mode === 'edit-issue' ? issue.title || '' : '';
  const ed = useMdEditor(initialText);
  const [title, setTitle] = useState(initialTitle);
  const [event, setEvent] = useState('COMMENT');
  const [reason, setReason] = useState('completed');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const posted = useRef(false);
  const alive = useRef(true);
  const closed = issue.state === 'closed';
  const own = !!(me && issue.user && issue.user.login === me);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const dirty = ed.text !== initialText || title !== initialTitle;
  const close = () => {
    if (!dirty || busy) {
      onClose();
      return;
    }
    appAlert(tr('Elveted a módosításokat?'), tr('A nem mentett változtatások elvesznek.'), [
      { text: tr('Mégse'), style: 'cancel' },
      { text: tr('Elvetés'), style: 'destructive', onPress: onClose },
    ]);
  };

  const submit = async (toggle) => {
    if (busy) return;
    setErr('');
    const body = ed.text.trim();
    try {
      if (mode === 'comment') {
        if (!body && !toggle) {
          setErr('Írj valamit a hozzászólás elé.');
          return;
        }
        setBusy(toggle ? 'toggle' : 'send');
        if (body && !posted.current) {
          await ghSend('POST', `${base}/issues/${number}/comments`, token, { body: ed.text });
          posted.current = true;
        }
        if (toggle) {
          await ghSend(
            'PATCH',
            `${base}/issues/${number}`,
            token,
            closed ? { state: 'open' } : { state: 'closed', ...(isPr ? {} : { state_reason: reason }) }
          );
        }
      } else if (mode === 'edit') {
        if (!body) {
          setErr('A hozzászólás nem lehet üres.');
          return;
        }
        setBusy('send');
        await ghSend('PATCH', cfg.target.url, token, { body: ed.text });
      } else if (mode === 'edit-issue') {
        if (!title.trim()) {
          setErr('Adj meg egy címet.');
          return;
        }
        setBusy('send');
        await ghSend('PATCH', `${base}/issues/${number}`, token, { title: title.trim(), body: ed.text });
      } else if (mode === 'review') {
        if (event !== 'APPROVE' && !body) {
          setErr('Ehhez a review-hoz írj egy üzenetet is.');
          return;
        }
        setBusy('send');
        await ghSend('POST', `${base}/pulls/${number}/reviews`, token, { event, ...(body ? { body: ed.text } : {}) });
      }
      onDone();
    } catch (e) {
      if (alive.current) {
        setErr(withDetail(e));
        setBusy('');
      }
    }
  };

  const heading =
    mode === 'comment' ? 'Új hozzászólás' : mode === 'edit' ? 'Hozzászólás szerkesztése' : mode === 'edit-issue' ? 'Szerkesztés' : 'Review leadása';
  const sendLabel =
    mode === 'comment' ? 'Hozzászólás' : mode === 'review' ? 'Review elküldése' : 'Mentés';
  const text = ed.text.trim();
  const toggleLabel = closed
    ? text
      ? 'Újranyitás hozzászólással'
      : 'Újranyitás'
    : text
    ? isPr
      ? 'Lezárás hozzászólással'
      : 'Lezárás hozzászólással'
    : 'Lezárás';

  return (
    <FormShell overline={`${owner}/${name}  #${number}`} title={heading} onClose={close} headerRight={<HistoryBtns h={ed.hist} />}>
      {mode === 'edit-issue' && (
        <View>
          <Text style={styles.editLabel}>{tr('Cím')}</Text>
          <TextInput style={styles.commitInput} value={title} onChangeText={setTitle} placeholder={tr('Cím')} placeholderTextColor={C.dim} />
        </View>
      )}
      {mode === 'review' && (
        <View>
          <View style={styles.cmpChips}>
            {[
              { k: 'COMMENT', l: 'Hozzászólás' },
              { k: 'APPROVE', l: 'Jóváhagyás' },
              { k: 'REQUEST_CHANGES', l: 'Változtatás kérése' },
            ].map((o) => {
              const off = own && o.k !== 'COMMENT';
              return (
                <Btn key={o.k} style={[styles.seg, event === o.k && styles.segOn, off && { opacity: 0.4 }]} onPress={() => !off && setEvent(o.k)}>
                  <Text style={styles.segText}>{tr(o.l)}</Text>
                </Btn>
              );
            })}
          </View>
          {own && <Text style={styles.cmpHint}>{tr('A saját pull requestedet nem hagyhatod jóvá, és változtatást sem kérhetsz rajta.')}</Text>}
        </View>
      )}
      <Text style={[styles.editLabel, { marginTop: 8 }]}>{tr(mode === 'review' ? 'Üzenet' : 'Szöveg')}</Text>
      <MdEditor ed={ed} ctx={ctx} minHeight={mode === 'review' ? 140 : 200} autoFocus={mode !== 'edit-issue'} placeholder="Írj valamit…" />

      {mode === 'comment' && canToggle && !closed && !isPr && (
        <View>
          <Text style={[styles.editLabel, { marginTop: 14 }]}>{tr('Lezárás oka')}</Text>
          <View style={styles.cmpChips}>
            {[
              { k: 'completed', l: 'Befejezett' },
              { k: 'not_planned', l: 'Nem tervezett' },
            ].map((o) => (
              <Btn key={o.k} style={[styles.seg, reason === o.k && styles.segOn]} onPress={() => setReason(o.k)}>
                <Text style={styles.segText}>{tr(o.l)}</Text>
              </Btn>
            ))}
          </View>
        </View>
      )}

      {!!err && <Text style={styles.formError}>{tr(err)}</Text>}
      <Btn style={[styles.cmpGreen, { marginTop: 20 }, !!busy && { opacity: 0.6 }]} onPress={() => submit(false)}>
        {busy === 'send' ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.cmpGreenText}>{tr(sendLabel)}</Text>}
      </Btn>
      {mode === 'comment' && canToggle && (
        <Btn style={[styles.cmpGhost, !!busy && { opacity: 0.6 }]} onPress={() => submit(true)}>
          {busy === 'toggle' ? <ActivityIndicator size="small" color={C.muted} /> : <Text style={styles.cmpGhostText}>{tr(toggleLabel)}</Text>}
        </Btn>
      )}
    </FormShell>
  );
}

function MergeSheet({ pr, repoInfo, owner, name, token, onClose, onDone }) {
  const base = `/repos/${owner}/${name}`;
  const methods = [
    { k: 'merge', l: 'Merge commit', ok: !repoInfo || repoInfo.allow_merge_commit !== false },
    { k: 'squash', l: 'Squash', ok: !repoInfo || repoInfo.allow_squash_merge !== false },
    { k: 'rebase', l: 'Rebase', ok: !repoInfo || repoInfo.allow_rebase_merge !== false },
  ].filter((m) => m.ok);
  const [method, setMethod] = useState(methods.length ? methods[0].k : 'merge');
  const [ct, setCt] = useState('');
  const [cm, setCm] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const defTitle = method === 'squash' ? `${pr.title} (#${pr.number})` : `Merge pull request #${pr.number} from ${pr.head.label}`;
  const go = async () => {
    if (busy) return;
    setBusy(true);
    setErr('');
    try {
      await ghSend('PUT', `${base}/pulls/${pr.number}/merge`, token, {
        merge_method: method,
        sha: pr.head.sha,
        ...(method !== 'rebase' && ct.trim() ? { commit_title: ct.trim() } : {}),
        ...(method !== 'rebase' && cm.trim() ? { commit_message: cm.trim() } : {}),
      });
      onDone();
    } catch (e) {
      if (alive.current) {
        setErr(withDetail(e));
        setBusy(false);
      }
    }
  };
  return (
    <FormShell overline={`${owner}/${name}  #${pr.number}`} title="Pull request egyesítése" onClose={onClose}>
      <Text style={styles.editLabel}>{tr('Egyesítés módja')}</Text>
      <View style={styles.cmpChips}>
        {methods.map((m) => (
          <Btn key={m.k} style={[styles.seg, method === m.k && styles.segOn]} onPress={() => setMethod(m.k)}>
            <Text style={styles.segText}>{m.l}</Text>
          </Btn>
        ))}
      </View>
      {method !== 'rebase' && (
        <View>
          <Text style={[styles.editLabel, { marginTop: 8 }]}>{tr('Commit címe')}</Text>
          <TextInput style={styles.commitInput} value={ct} onChangeText={setCt} placeholder={defTitle} placeholderTextColor={C.dim} />
          <Text style={styles.editLabel}>{tr('Commit leírása')}</Text>
          <TextInput
            style={[styles.commitInput, { minHeight: 90 }]}
            value={cm}
            onChangeText={setCm}
            placeholder={tr('Opcionális')}
            placeholderTextColor={C.dim}
            multiline
            textAlignVertical="top"
          />
        </View>
      )}
      <Text style={styles.cmpHint}>{`${pr.head.label} → ${pr.base.ref}`}</Text>
      {!!err && <Text style={styles.formError}>{tr(err)}</Text>}
      <Btn style={[styles.cmpGreen, { marginTop: 20 }, busy && { opacity: 0.6 }]} onPress={go}>
        {busy ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.cmpGreenText}>{tr('Egyesítés megerősítése')}</Text>}
      </Btn>
    </FormShell>
  );
}

function MetaSheet({ owner, name, number, token, issue, onClose, onDone }) {
  const base = `/repos/${owner}/${name}`;
  const [labels, setLabels] = useState(null);
  const [people, setPeople] = useState(null);
  const [selL, setSelL] = useState(() => new Set((issue.labels || []).map((l) => (typeof l === 'string' ? l : l.name))));
  const [selA, setSelA] = useState(() => new Set((issue.assignees || []).map((a) => a.login)));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    ghGetAll(`${base}/labels`, token, 3)
      .then((l) => alive.current && setLabels(l))
      .catch(() => alive.current && setLabels([]));
    ghGetAll(`${base}/assignees`, token, 3)
      .then((l) => alive.current && setPeople(l))
      .catch(() => alive.current && setPeople([]));
    return () => {
      alive.current = false;
    };
  }, [base, token]);
  const flip = (set, setter, v) =>
    setter(() => {
      const n = new Set(set);
      if (n.has(v)) n.delete(v);
      else n.add(v);
      return n;
    });
  const save = async () => {
    if (busy) return;
    setBusy(true);
    setErr('');
    try {
      await ghSend('PATCH', `${base}/issues/${number}`, token, { labels: Array.from(selL), assignees: Array.from(selA) });
      onDone();
    } catch (e) {
      if (alive.current) {
        setErr(withDetail(e));
        setBusy(false);
      }
    }
  };
  return (
    <FormShell overline={`${owner}/${name}  #${number}`} title="Címkék és hozzárendeltek" onClose={onClose}>
      <Text style={styles.editLabel}>{tr('Címkék')}</Text>
      {labels === null ? (
        <ActivityIndicator color={C.muted} style={{ marginVertical: 14 }} />
      ) : labels.length === 0 ? (
        <Text style={styles.cmpHint}>{tr('Ebben a repóban még nincs címke.')}</Text>
      ) : (
        <View style={styles.cmpChips}>
          {labels.map((l) => (
            <Btn key={l.id} style={[styles.seg, selL.has(l.name) && styles.segOn]} onPress={() => flip(selL, setSelL, l.name)}>
              <View style={styles.rowCenter}>
                <View style={[styles.thLabelDot, { backgroundColor: `#${l.color || '888888'}` }]} />
                <Text style={styles.segText}>{l.name}</Text>
              </View>
            </Btn>
          ))}
        </View>
      )}
      <Text style={[styles.editLabel, { marginTop: 14 }]}>{tr('Hozzárendeltek')}</Text>
      {people === null ? (
        <ActivityIndicator color={C.muted} style={{ marginVertical: 14 }} />
      ) : (
        <View style={styles.cmpChips}>
          {people.map((p) => (
            <Btn key={p.login} style={[styles.seg, selA.has(p.login) && styles.segOn]} onPress={() => flip(selA, setSelA, p.login)}>
              <Text style={styles.segText}>{p.login}</Text>
            </Btn>
          ))}
        </View>
      )}
      {!!err && <Text style={styles.formError}>{tr(err)}</Text>}
      <Btn style={[styles.cmpGreen, { marginTop: 20 }, busy && { opacity: 0.6 }]} onPress={save}>
        {busy ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.cmpGreenText}>{tr('Mentés')}</Text>}
      </Btn>
    </FormShell>
  );
}

function ThreadScreen({ target, token, onClose, onFallback, onChanged }) {
  const me = useMe();
  const { owner, name } = target;
  const base = `/repos/${owner}/${name}`;
  const [number, setNumber] = useState(target.number || null);
  const [latestId, setLatestId] = useState(null);
  const [issue, setIssue] = useState(null);
  const [pr, setPr] = useState(null);
  const [events, setEvents] = useState([]);
  const [repoInfo, setRepoInfo] = useState(null);
  const [checks, setChecks] = useState(null);
  const [files, setFiles] = useState(null);
  const [tab, setTab] = useState('conv');
  const [openF, setOpenF] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [actErr, setActErr] = useState('');
  const [editor, setEditor] = useState(null);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [metaOpen, setMetaOpen] = useState(false);
  const [sheet, setSheet] = useState(null);
  const [child, setChild] = useState(null);
  const gh = useGhLinks();
  const [busy, setBusy] = useState('');
  const scrollRef = useRef(null);
  const posRef = useRef({});
  const seq = useRef(0);
  const alive = useRef(true);
  const didScroll = useRef(false);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    if (number || !target.notif) return undefined;
    const n = target.notif;
    const quick = String(n.url || '').match(/\/(?:issues|pulls?)\/(\d+)(?:[/?#]|$)/);
    let off = false;
    (async () => {
      try {
        const th = await ghGet(`/notifications/threads/${encodeURIComponent(n.id)}`, token);
        if (off) return;
        const s = th.subject || {};
        const m = String(s.url || '').match(/\/(?:issues|pulls)\/(\d+)$/);
        if (m && (s.type === 'Issue' || s.type === 'PullRequest')) {
          const lc = String(s.latest_comment_url || '').match(/\/comments\/(\d+)$/);
          setLatestId(lc ? Number(lc[1]) : null);
          setNumber(Number(m[1]));
          return;
        }
        const rel = String(s.url || '').match(/\/releases\/(\d+)$/);
        onFallback && onFallback({ relId: rel ? Number(rel[1]) : null, url: apiToHtml(s.url, th.repository && th.repository.html_url) });
      } catch (e) {
        if (off) return;
        if (quick) setNumber(Number(quick[1]));
        else onFallback && onFallback({ url: null });
      }
    })();
    return () => {
      off = true;
    };
  }, [number, target.notif, token]);

  useEffect(() => {
    ghGet(base, token)
      .then((d) => alive.current && setRepoInfo(d))
      .catch(() => {});
  }, [base, token]);

  const loadChecks = useCallback(
    (sha, id) => {
      Promise.all([
        ghGet(`${base}/commits/${sha}/check-runs?per_page=100`, token).catch(() => null),
        ghGet(`${base}/commits/${sha}/status`, token).catch(() => null),
      ]).then(([cr, st]) => {
        if (!alive.current || id !== seq.current) return;
        let ok = 0;
        let bad = 0;
        let wait = 0;
        ((cr && cr.check_runs) || []).forEach((r) => {
          if (r.status !== 'completed') wait++;
          else if (['success', 'neutral', 'skipped'].includes(r.conclusion)) ok++;
          else bad++;
        });
        ((st && st.statuses) || []).forEach((s) => {
          if (s.state === 'success') ok++;
          else if (s.state === 'pending') wait++;
          else bad++;
        });
        setChecks(ok + bad + wait ? { ok, bad, wait } : null);
      });
    },
    [base, token]
  );

  const load = useCallback(
    async (silent) => {
      if (!number) return;
      const id = ++seq.current;
      if (!silent) setLoading(true);
      setError('');
      try {
        const iss = await ghGet(`${base}/issues/${number}`, token);
        if (id !== seq.current || !alive.current) return;
        setIssue(iss);
        const isPr = !!iss.pull_request;
        const tlP = ghGetAll(`${base}/issues/${number}/timeline`, token, 5).catch(() =>
          ghGetAll(`${base}/issues/${number}/comments`, token, 5).then((l) => l.map((c) => ({ ...c, event: 'commented' })))
        );
        const [tl, p] = await Promise.all([
          tlP,
          isPr ? ghGet(`${base}/pulls/${number}`, token).catch(() => null) : Promise.resolve(null),
        ]);
        if (id !== seq.current || !alive.current) return;
        setEvents(tl);
        setPr(p);
        if (p && p.state === 'open' && p.mergeable === null) {
          setTimeout(() => {
            if (!alive.current || id !== seq.current) return;
            ghGet(`${base}/pulls/${number}`, token)
              .then((q) => alive.current && setPr(q))
              .catch(() => {});
          }, 2500);
        }
        if (p && p.head && p.head.sha) loadChecks(p.head.sha, id);
        else setChecks(null);
      } catch (e) {
        if (id === seq.current && alive.current) setError(errText(e));
      } finally {
        if (id === seq.current && alive.current) setLoading(false);
      }
    },
    [number, base, token, loadChecks]
  );

  useEffect(() => {
    load(false);
  }, [load]);

  useEffect(() => {
    if (tab !== 'files' || files || !number) return;
    ghGetAll(`${base}/pulls/${number}/files`, token, 3)
      .then((l) => alive.current && setFiles(l))
      .catch(() => alive.current && setFiles('err'));
  }, [tab, files, number, base, token]);

  useEffect(() => {
    if (didScroll.current || loading || !issue || !target.notif) return;
    didScroll.current = true;
    setTimeout(() => {
      const sc = scrollRef.current;
      if (!sc) return;
      const y = latestId ? posRef.current[`c${latestId}`] : null;
      if (y != null) sc.scrollTo({ y: Math.max(0, (posRef.current.top || 0) + (posRef.current.tl || 0) + y - 10), animated: false });
      else sc.scrollToEnd({ animated: false });
    }, 400);
  }, [loading, issue, target.notif, latestId]);

  const ctx = useMemo(
    () => ({
      owner,
      name,
      token,
      dir: '',
      onLink: (href) => {
        const h = String(href || '').trim();
        const m = h.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/(?:issues|pull)\/(\d+)/i);
        if (m) setChild({ owner: m[1], name: m[2], number: Number(m[3]) });
        else if (h && !h.startsWith('#')) gh.open(h).catch(() => {});
      },
    }),
    [owner, name, token, gh.open]
  );

  const reviews = useMemo(() => {
    const by = {};
    events.forEach((e) => {
      if (e.event === 'reviewed' && e.user) {
        const s = String(e.state || '').toLowerCase();
        if (s === 'approved' || s === 'changes_requested') by[e.user.login] = s;
        else if (s === 'dismissed') delete by[e.user.login];
      }
    });
    const v = Object.keys(by).map((k) => by[k]);
    return { approved: v.filter((x) => x === 'approved').length, changes: v.filter((x) => x === 'changes_requested').length };
  }, [events]);

  const isPr = !!(issue && issue.pull_request);
  const canPush = !!(repoInfo && repoInfo.permissions && repoInfo.permissions.push);
  const mine = !!(issue && me && issue.user && issue.user.login === me);
  const canToggle = !!issue && (canPush || mine);
  const st = issue ? threadState(issue, pr) : null;
  const issueAuthor = issue && issue.user ? issue.user.login : '';
  const changed = () => {
    load(true);
    onChanged && onChanged();
  };

  const quoteOf = (b) => {
    const t = String(b || '').trim();
    return t ? `${t.split('\n').map((l) => `> ${l}`).join('\n')}\n\n` : '';
  };
  const later = (fn) => {
    setSheet(null);
    setTimeout(fn, 350);
  };
  const confirmDelete = (c) => {
    appAlert(tr('Törlöd a hozzászólást?'), tr('Ez nem vonható vissza.'), [
      { text: tr('Mégse'), style: 'cancel' },
      {
        text: tr('Törlés'),
        style: 'destructive',
        onPress: async () => {
          try {
            await ghDelete(c.url, token);
            changed();
          } catch (e) {
            setActErr(withDetail(e));
          }
        },
      },
    ]);
  };
  const openMenu = (c) => {
    const own = !!(c.user && me && c.user.login === me);
    const items = [{ id: 'q', title: 'Idézés', onPress: () => later(() => setEditor({ mode: 'comment', initial: quoteOf(c.body) })) }];
    if (c.kind === 'body' && (own || canPush)) {
      items.push({ id: 'e', title: 'Szerkesztés', onPress: () => later(() => setEditor({ mode: 'edit-issue' })) });
    } else if ((c.kind === 'comment' || c.kind === 'review-comment') && (own || canPush)) {
      items.push({ id: 'e', title: 'Szerkesztés', onPress: () => later(() => setEditor({ mode: 'edit', target: c })) });
      items.push({ id: 'd', title: 'Törlés', onPress: () => later(() => confirmDelete(c)) });
    }
    setSheet({ title: 'Hozzászólás', loading: false, items });
  };

  const updateBranch = async () => {
    if (busy || !pr) return;
    setBusy('update');
    setActErr('');
    try {
      await ghSend('PUT', `${base}/pulls/${number}/update-branch`, token, { expected_head_sha: pr.head.sha });
      setTimeout(() => alive.current && changed(), 2000);
    } catch (e) {
      setActErr(withDetail(e));
    }
    setBusy('');
  };
  const deleteBranch = () => {
    if (!pr) return;
    appAlert(tr('Törlöd az ágat?'), pr.head.ref, [
      { text: tr('Mégse'), style: 'cancel' },
      {
        text: tr('Törlés'),
        style: 'destructive',
        onPress: async () => {
          try {
            await ghDelete(`${base}/git/refs/heads/${encPath(pr.head.ref)}`, token);
            changed();
          } catch (e) {
            setActErr(withDetail(e));
          }
        },
      },
    ]);
  };

  const L = (hu, en) => (CUR_LANG === 'en' ? en : hu);
  const B = (s) => <Text style={styles.evBold}>{s}</Text>;
  const eventView = (ev) => {
    const A = B((ev.actor && ev.actor.login) || 'ghost');
    switch (ev.event) {
      case 'labeled':
        return { icon: 'pricetag-outline', color: '#4ade80', node: L(<>{A} címkét adott hozzá: {B(ev.label && ev.label.name)}</>, <>{A} added the {B(ev.label && ev.label.name)} label</>) };
      case 'unlabeled':
        return { icon: 'pricetag-outline', color: C.muted, node: L(<>{A} eltávolította a címkét: {B(ev.label && ev.label.name)}</>, <>{A} removed the {B(ev.label && ev.label.name)} label</>) };
      case 'assigned': {
        const a = ev.assignee && ev.assignee.login;
        const self = a && ev.actor && a === ev.actor.login;
        return { icon: 'person-add-outline', color: '#4ade80', node: self ? L(<>{A} magához rendelte</>, <>{A} self-assigned this</>) : L(<>{A} hozzárendelte: {B(a)}</>, <>{A} assigned {B(a)}</>) };
      }
      case 'unassigned':
        return { icon: 'person-remove-outline', color: C.muted, node: L(<>{A} levette a hozzárendelést: {B(ev.assignee && ev.assignee.login)}</>, <>{A} unassigned {B(ev.assignee && ev.assignee.login)}</>) };
      case 'closed':
        return { icon: 'checkmark-circle-outline', color: isPr ? '#ff6b6b' : '#b388ff', node: L(<>{A} lezárta</>, <>{A} closed this</>) };
      case 'reopened':
        return { icon: 'refresh-outline', color: '#4ade80', node: L(<>{A} újranyitotta</>, <>{A} reopened this</>) };
      case 'merged':
        return { icon: 'git-merge-outline', color: '#b388ff', node: L(<>{A} egyesítette a pull requestet</>, <>{A} merged this pull request</>) };
      case 'renamed':
        return { icon: 'create-outline', color: C.muted, node: L(<>{A} átnevezte: „{ev.rename && ev.rename.from}” → „{B(ev.rename && ev.rename.to)}”</>, <>{A} renamed this from “{ev.rename && ev.rename.from}” to “{B(ev.rename && ev.rename.to)}”</>) };
      case 'review_requested': {
        const r = (ev.requested_reviewer && ev.requested_reviewer.login) || (ev.requested_team && ev.requested_team.name);
        return { icon: 'eye-outline', color: '#b388ff', node: L(<>{A} review-t kért: {B(r)}</>, <>{A} requested a review from {B(r)}</>) };
      }
      case 'review_request_removed': {
        const r = (ev.requested_reviewer && ev.requested_reviewer.login) || (ev.requested_team && ev.requested_team.name);
        return { icon: 'eye-off-outline', color: C.muted, node: L(<>{A} visszavonta a review kérést: {B(r)}</>, <>{A} removed the review request for {B(r)}</>) };
      }
      case 'ready_for_review':
        return { icon: 'git-pull-request-outline', color: '#4ade80', node: L(<>{A} véglegesítette (kész a review-ra)</>, <>{A} marked this as ready for review</>) };
      case 'convert_to_draft':
        return { icon: 'git-pull-request-outline', color: C.muted, node: L(<>{A} piszkozattá alakította</>, <>{A} marked this as a draft</>) };
      case 'head_ref_force_pushed':
        return { icon: 'git-branch-outline', color: '#ffb74d', node: L(<>{A} force-pusholt az ágra</>, <>{A} force-pushed the branch</>) };
      case 'head_ref_deleted':
        return { icon: 'trash-outline', color: C.muted, node: L(<>{A} törölte az ágat</>, <>{A} deleted the branch</>) };
      case 'head_ref_restored':
        return { icon: 'git-branch-outline', color: '#4ade80', node: L(<>{A} visszaállította az ágat</>, <>{A} restored the branch</>) };
      case 'milestoned':
        return { icon: 'flag-outline', color: '#4da3ff', node: L(<>{A} mérföldkőhöz adta: {B(ev.milestone && ev.milestone.title)}</>, <>{A} added this to the {B(ev.milestone && ev.milestone.title)} milestone</>) };
      case 'demilestoned':
        return { icon: 'flag-outline', color: C.muted, node: L(<>{A} levette a mérföldkőről: {B(ev.milestone && ev.milestone.title)}</>, <>{A} removed this from the {B(ev.milestone && ev.milestone.title)} milestone</>) };
      case 'locked':
        return { icon: 'lock-closed-outline', color: '#ffb74d', node: L(<>{A} zárolta a beszélgetést</>, <>{A} locked the conversation</>) };
      case 'unlocked':
        return { icon: 'lock-open-outline', color: C.muted, node: L(<>{A} feloldotta a beszélgetést</>, <>{A} unlocked the conversation</>) };
      case 'cross-referenced': {
        const si = ev.source && ev.source.issue;
        if (!si) return null;
        const full = (si.repository && si.repository.full_name) || `${owner}/${name}`;
        const [ro, rn] = full.split('/');
        return {
          icon: 'link-outline',
          color: C.muted,
          node: L(<>{A} hivatkozott erre: {B(`#${si.number}`)} {si.title}</>, <>{A} referenced this from {B(`#${si.number}`)} {si.title}</>),
          onPress: () => setChild({ owner: ro, name: rn, number: si.number }),
        };
      }
      default:
        return null;
    }
  };

  const renderEvent = (ev, i) => {
    const key = `${ev.event}-${ev.id || ev.node_id || ev.sha || i}`;
    if (ev.event === 'commented') {
      const c = { ...ev, assoc: ev.author_association, kind: 'comment', url: `${base}/issues/comments/${ev.id}` };
      return (
        <CommentCard
          key={key}
          c={c}
          issueAuthor={issueAuthor}
          ctx={ctx}
          token={token}
          reactBase={`${base}/issues/comments/${ev.id}`}
          onMenu={openMenu}
          tint={latestId === ev.id ? '#4da3ff' : undefined}
          onLayout={(e) => {
            posRef.current[`c${ev.id}`] = e.nativeEvent.layout.y;
          }}
        />
      );
    }
    if (ev.event === 'reviewed') {
      const s = String(ev.state || '').toLowerCase();
      const map = {
        approved: { icon: 'checkmark-circle-outline', color: '#4ade80', hu: 'jóváhagyta', en: 'approved these changes' },
        changes_requested: { icon: 'close-circle-outline', color: '#ff6b6b', hu: 'változtatást kért', en: 'requested changes' },
        dismissed: { icon: 'remove-circle-outline', color: C.muted, hu: 'review elvetve', en: 'review dismissed' },
        commented: { icon: 'chatbubble-outline', color: C.muted, hu: 'review-t írt', en: 'reviewed' },
      };
      const m = map[s] || map.commented;
      const who = (ev.user && ev.user.login) || 'ghost';
      if (!ev.body || !ev.body.trim()) {
        return (
          <EventRow key={key} icon={m.icon} color={m.color} time={agoStr(ev.submitted_at)}>
            {B(who)} {L(m.hu, m.en)}
          </EventRow>
        );
      }
      const c = { ...ev, created_at: ev.submitted_at, assoc: ev.author_association, kind: 'review' };
      return (
        <CommentCard key={key} c={c} issueAuthor={issueAuthor} ctx={ctx} token={token} onMenu={openMenu} headline={L(m.hu, m.en)} tint={m.color === C.muted ? undefined : m.color} />
      );
    }
    if (ev.event === 'line-commented') {
      return (
        <View key={key}>
          {(ev.comments || []).map((cm, k) => {
            const c = {
              ...cm,
              assoc: cm.author_association,
              kind: 'review-comment',
              path: k === 0 ? cm.path : null,
              hunk: k === 0 ? cm.diff_hunk : null,
              url: `${base}/pulls/comments/${cm.id}`,
            };
            return (
              <CommentCard
                key={`rc${cm.id}`}
                c={c}
                issueAuthor={issueAuthor}
                ctx={ctx}
                token={token}
                reactBase={`${base}/pulls/comments/${cm.id}`}
                onMenu={openMenu}
                tint={latestId === cm.id ? '#4da3ff' : undefined}
                onLayout={(e) => {
                  posRef.current[`c${cm.id}`] = e.nativeEvent.layout.y;
                }}
              />
            );
          })}
        </View>
      );
    }
    if (ev.event === 'committed') {
      const first = String(ev.message || '').split('\n')[0];
      const sha = String(ev.sha || '');
      return (
        <EventRow
          key={key}
          icon="git-commit-outline"
          color={C.muted}
          time={agoStr(ev.author && ev.author.date)}
          onPress={() => openExternal(ev.html_url || `https://github.com/${owner}/${name}/commit/${sha}`)}
        >
          {B(sha.slice(0, 7))} {first}
        </EventRow>
      );
    }
    const v = eventView(ev);
    if (!v) return null;
    return (
      <EventRow key={key} icon={v.icon} color={v.color} time={agoStr(ev.created_at)} onPress={v.onPress}>
        {v.node}
      </EventRow>
    );
  };

  const ms = pr && pr.mergeable_state;
  const mergeMsg =
    ms === 'clean' || ms === 'has_hooks'
      ? 'Készen áll az egyesítésre.'
      : ms === 'unstable'
      ? 'Nem minden ellenőrzés sikeres, de egyesíthető.'
      : ms === 'blocked'
      ? 'Az egyesítést blokkolja valami (review vagy kötelező ellenőrzés).'
      : ms === 'behind'
      ? 'Az ág le van maradva a cél ágtól.'
      : ms === 'dirty'
      ? 'Merge-ütközés van, ezt a GitHubon kell feloldani.'
      : ms === 'draft' || (pr && pr.draft)
      ? 'Ez egy piszkozat, a GitHubon tedd véglegessé.'
      : 'Az állapot ellenőrzése folyamatban…';
  const canMerge = !!pr && ms !== 'dirty' && ms !== 'draft' && !pr.draft;
  const sameRepoHead = !!(pr && pr.head && pr.head.repo && pr.head.repo.full_name === `${owner}/${name}`);
  const canDelBranch =
    !!pr && canPush && sameRepoHead && issue.state === 'closed' && pr.head.ref !== (repoInfo && repoInfo.default_branch) && !events.some((e) => e.event === 'head_ref_deleted');

  const headTitle = issue ? `${isPr ? 'Pull request' : 'Issue'} #${number}` : number ? `#${number}` : (target.notif && target.notif.title) || 'Értesítés';

  return (
    <Modal animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.repoWrap}>
        <View style={styles.repoHead}>
          <Btn style={styles.roundBtn} onPress={onClose}>
            <Ionicons name="arrow-back" size={20} color={ic('arrow-back')} />
          </Btn>
          <View style={{ flex: 1 }}>
            <Text style={styles.repoOver} numberOfLines={1}>{`${owner}/${name}`}</Text>
            <Text style={styles.repoTitle} numberOfLines={1}>{tr(headTitle)}</Text>
          </View>
          {!!issue && (mine || canPush) && (
            <Btn style={styles.roundBtn} onPress={() => setEditor({ mode: 'edit-issue' })}>
              <Ionicons name="create-outline" size={19} color={ic('create-outline')} />
            </Btn>
          )}
          {!!issue && (
            <Btn style={styles.roundBtn} onPress={() => openExternal(issue.html_url)}>
              <Ionicons name="open-outline" size={19} color={ic('open-outline')} />
            </Btn>
          )}
        </View>

        <PullScroll
          ref={scrollRef}
          contentContainerStyle={styles.repoBody}
          showsVerticalScrollIndicator={false}
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            Promise.resolve(load(true)).then(() => alive.current && setRefreshing(false));
          }}
        >
          {(loading || (!number && !error)) && !issue && <ActivityIndicator color={C.muted} style={{ marginVertical: 24 }} />}
          {!!error && (
            <View style={{ alignItems: 'center', paddingVertical: 20 }}>
              <Text style={styles.errorBanner}>{tr(error)}</Text>
              <Btn style={styles.primaryBtn} onPress={() => openExternal(`https://github.com/${owner}/${name}/issues/${number}`)}>
                <Text style={styles.primaryBtnText}>{tr('Megnyitás GitHubon')}</Text>
              </Btn>
            </View>
          )}
          {!!actErr && <Text style={styles.errorBanner}>{tr(actErr)}</Text>}

          {!!issue && !error && (
            <View
              onLayout={(e) => {
                posRef.current.top = e.nativeEvent.layout.y;
              }}
            >
              <AText style={styles.thTitle}>{issue.title}</AText>
              <View style={styles.thSubRow}>
                <View style={[styles.thBadge, { backgroundColor: st.color }]}>
                  <Ionicons name={st.icon} size={14} color="#000" />
                  <Text style={styles.thBadgeText}>{tr(st.label)}</Text>
                </View>
                <Text style={styles.thSub}>{`${(issue.user && issue.user.login) || 'ghost'}  ·  ${tr(agoStr(issue.created_at))}`}</Text>
              </View>

              {isPr && !!pr && (
                <View style={styles.thBox}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.thBranchRow}>
                      <Text style={styles.thBranch} numberOfLines={1}>{pr.head.label}</Text>
                      <Ionicons name="arrow-forward" size={14} color={C.muted} />
                      <Text style={styles.thBranch} numberOfLines={1}>{pr.base.ref}</Text>
                    </View>
                    <Text style={[styles.thBoxText, { marginTop: 8 }]}>
                      {`${pr.commits} commit  ·  ${pr.changed_files} ${tr('fájl')}  ·  +${pr.additions} −${pr.deletions}`}
                    </Text>
                  </View>
                </View>
              )}

              {!!(issue.labels && issue.labels.length) && (
                <View style={styles.thLabels}>
                  {issue.labels.map((l) => (
                    <View key={l.id || l.name} style={[styles.thLabel, { borderColor: `#${l.color || '888888'}` }]}>
                      <View style={[styles.thLabelDot, { backgroundColor: `#${l.color || '888888'}` }]} />
                      <Text style={styles.thLabelText}>{l.name}</Text>
                    </View>
                  ))}
                </View>
              )}
              {!!(issue.assignees && issue.assignees.length) && (
                <View style={styles.thLabels}>
                  {issue.assignees.map((a) => (
                    <View key={a.login} style={styles.thAssignee}>
                      <UserDot user={a} size={18} />
                      <Text style={styles.thLabelText}>{a.login}</Text>
                    </View>
                  ))}
                </View>
              )}
              {canPush && !!token && (
                <Btn style={styles.thMetaBtn} onPress={() => setMetaOpen(true)}>
                  <Ionicons name="pricetag-outline" size={15} color={ic('pricetag-outline')} />
                  <Text style={styles.thMetaBtnText}>{tr('Címkék és hozzárendeltek')}</Text>
                </Btn>
              )}

              {isPr && !!checks && (
                <Btn style={styles.thBox} onPress={() => openExternal(`${issue.html_url}/checks`)}>
                  <Ionicons
                    name={checks.bad ? 'close-circle' : checks.wait ? 'time-outline' : 'checkmark-circle'}
                    size={19}
                    color={checks.bad ? '#ff6b6b' : checks.wait ? '#ffd54f' : '#4ade80'}
                  />
                  <Text style={[styles.thBoxText, { flex: 1 }]}>
                    {checks.bad
                      ? `${checks.bad}/${checks.ok + checks.bad + checks.wait} ${T2('ellenőrzés sikertelen', 'checks failing')}`
                      : checks.wait
                      ? `${checks.wait}/${checks.ok + checks.bad + checks.wait} ${T2('ellenőrzés folyamatban', 'checks pending')}`
                      : `${T2('Minden ellenőrzés sikeres', 'All checks passed')} (${checks.ok})`}
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color={C.muted} />
                </Btn>
              )}
              {isPr && (reviews.approved > 0 || reviews.changes > 0) && (
                <View style={styles.thBox}>
                  <Ionicons name="eye-outline" size={18} color={reviews.changes ? '#ff6b6b' : '#4ade80'} />
                  <Text style={[styles.thBoxText, { flex: 1 }]}>
                    {[
                      reviews.changes ? `${reviews.changes} ${T2('változtatást kért', 'requested changes')}` : '',
                      reviews.approved ? `${reviews.approved} ${T2('jóváhagyás', 'approved')}` : '',
                    ]
                      .filter(Boolean)
                      .join('  ·  ')}
                  </Text>
                </View>
              )}

              {isPr && !!pr && issue.state === 'open' && canPush && !!token && (
                <View style={[styles.thBox, { flexDirection: 'column', alignItems: 'stretch' }]}>
                  <Text style={styles.thBoxText}>{tr(mergeMsg)}</Text>
                  <View style={[styles.rowCenter, { gap: 8, marginTop: 10, flexWrap: 'wrap' }]}>
                    <Btn style={[styles.cmpGreen, { paddingVertical: 10, paddingHorizontal: 16 }, !canMerge && { opacity: 0.4 }]} onPress={() => canMerge && setMergeOpen(true)}>
                      <Text style={styles.cmpGreenText}>{tr('Egyesítés…')}</Text>
                    </Btn>
                    {ms === 'behind' && (
                      <Btn style={[styles.thGhost, busy === 'update' && { opacity: 0.5 }]} onPress={updateBranch}>
                        <Text style={styles.thGhostText}>{tr('Ág frissítése')}</Text>
                      </Btn>
                    )}
                  </View>
                </View>
              )}
              {canDelBranch && (
                <View style={styles.thBox}>
                  <Text style={[styles.thBoxText, { flex: 1 }]}>{pr.head.ref}</Text>
                  <Btn style={styles.thGhost} onPress={deleteBranch}>
                    <Text style={styles.thGhostText}>{tr('Ág törlése')}</Text>
                  </Btn>
                </View>
              )}

              {isPr && (
                <View style={[styles.segRow, { marginTop: 4 }]}>
                  <Btn style={[styles.seg, tab === 'conv' && styles.segOn]} onPress={() => setTab('conv')}>
                    <Text style={styles.segText}>{tr('Beszélgetés')}</Text>
                  </Btn>
                  <Btn style={[styles.seg, tab === 'files' && styles.segOn]} onPress={() => setTab('files')}>
                    <Text style={styles.segText}>{`${tr('Fájlok')}${pr ? ` (${pr.changed_files})` : ''}`}</Text>
                  </Btn>
                </View>
              )}

              {tab === 'conv' ? (
                <View>
                  <CommentCard
                    c={{ id: 'body', user: issue.user, body: issue.body, created_at: issue.created_at, updated_at: issue.updated_at, assoc: issue.author_association, reactions: issue.reactions, kind: 'body' }}
                    issueAuthor={issueAuthor}
                    ctx={ctx}
                    token={token}
                    reactBase={`${base}/issues/${number}`}
                    onMenu={openMenu}
                  />
                  <View
                    onLayout={(e) => {
                      posRef.current.tl = e.nativeEvent.layout.y;
                    }}
                  >
                    {events.map(renderEvent)}
                  </View>
                </View>
              ) : files === null ? (
                <ActivityIndicator color={C.muted} style={{ marginVertical: 24 }} />
              ) : files === 'err' ? (
                <Text style={styles.repoNote}>{tr('Nem sikerült betölteni a fájlokat.')}</Text>
              ) : files.length === 0 ? (
                <Text style={styles.repoNote}>{tr('Nincs módosított fájl.')}</Text>
              ) : (
                <View style={styles.fileList}>
                  {files.map((f, i) => {
                    const icon =
                      f.status === 'added' ? 'add-circle-outline' : f.status === 'removed' ? 'remove-circle-outline' : f.status === 'renamed' ? 'swap-horizontal-outline' : 'create-outline';
                    const open = openF === f.filename;
                    return (
                      <View key={f.filename} style={i === files.length - 1 && !open ? null : { borderBottomWidth: 1, borderColor: C.gray }}>
                        <Btn style={[styles.fileRow, { borderBottomWidth: 0 }]} onPress={() => setOpenF(open ? null : f.filename)}>
                          <Ionicons name={icon} size={19} color={ic(icon)} />
                          <Text style={styles.fileName} numberOfLines={1} ellipsizeMode="head">{f.filename}</Text>
                          <Text style={styles.diffStatAdd}>{`+${f.additions}`}</Text>
                          <Text style={styles.diffStatDel}>{`−${f.deletions}`}</Text>
                        </Btn>
                        {open && (f.patch ? <PatchView patch={f.patch} /> : <Text style={styles.repoNote}>{tr('Nincs megjeleníthető diff (bináris vagy túl nagy fájl).')}</Text>)}
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          )}
        </PullScroll>

        {!!issue && !error && !!token && (
          <View style={styles.thBar}>
            {issue.locked && !canPush ? (
              <View style={[styles.thReply, { opacity: 0.6 }]}>
                <Ionicons name="lock-closed-outline" size={17} color={ic('lock-closed-outline')} />
                <Text style={styles.thReplyText}>{tr('A beszélgetés zárolva van.')}</Text>
              </View>
            ) : (
              <Btn style={styles.thReply} onPress={() => setEditor({ mode: 'comment' })}>
                <Ionicons name="chatbubble-outline" size={17} color={ic('chatbubble-outline')} />
                <Text style={styles.thReplyText}>{tr('Hozzászólás írása…')}</Text>
              </Btn>
            )}
            {isPr && st.key !== 'merged' && (
              <Btn style={styles.roundBtn} onPress={() => setEditor({ mode: 'review' })}>
                <Ionicons name="eye-outline" size={19} color={ic('eye-outline')} />
              </Btn>
            )}
          </View>
        )}

        {!!editor && !!issue && (
          <ThreadEditor
            cfg={editor}
            owner={owner}
            name={name}
            number={number}
            token={token}
            issue={issue}
            isPr={isPr}
            canToggle={canToggle}
            ctx={ctx}
            onClose={() => setEditor(null)}
            onDone={() => {
              setEditor(null);
              changed();
              setTimeout(() => scrollRef.current && editor.mode !== 'edit' && editor.mode !== 'edit-issue' && scrollRef.current.scrollToEnd({ animated: true }), 700);
            }}
          />
        )}
        {mergeOpen && !!pr && (
          <MergeSheet
            pr={pr}
            repoInfo={repoInfo}
            owner={owner}
            name={name}
            token={token}
            onClose={() => setMergeOpen(false)}
            onDone={() => {
              setMergeOpen(false);
              changed();
            }}
          />
        )}
        {metaOpen && !!issue && (
          <MetaSheet
            owner={owner}
            name={name}
            number={number}
            token={token}
            issue={issue}
            onClose={() => setMetaOpen(false)}
            onDone={() => {
              setMetaOpen(false);
              changed();
            }}
          />
        )}
        <ListSheet data={sheet} onClose={() => setSheet(null)} />
        {!!child && <ThreadScreen target={child} token={token} onClose={() => setChild(null)} />}
        {gh.layer}
      </View>
    </Modal>
  );
}

function ThreadList({ owner, name, token, kind, onClose, onNew }) {
  const isPr = kind === 'pr';
  const [state, setState] = useState('open');
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState(null);
  const seq = useRef(0);

  const load = useCallback(
    async (st, p) => {
      const id = ++seq.current;
      setLoading(true);
      setErr('');
      try {
        const q = encodeURIComponent(`repo:${owner}/${name} is:${isPr ? 'pr' : 'issue'} is:${st}`);
        const d = await ghGet(`/search/issues?q=${q}&sort=created&order=desc&per_page=30&page=${p}`, token);
        if (id !== seq.current) return;
        setTotal(d.total_count || 0);
        setItems((prev) => (p === 1 ? d.items || [] : prev.concat(d.items || [])));
        setPage(p);
      } catch (e) {
        if (id === seq.current) setErr(errText(e));
      } finally {
        if (id === seq.current) setLoading(false);
      }
    },
    [owner, name, token, isPr]
  );

  useEffect(() => {
    load(state, 1);
  }, [state, load]);

  return (
    <Modal animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.repoWrap}>
        <View style={styles.repoHead}>
          <Btn style={styles.roundBtn} onPress={onClose}>
            <Ionicons name="arrow-back" size={20} color={ic('arrow-back')} />
          </Btn>
          <View style={{ flex: 1 }}>
            <Text style={styles.repoOver} numberOfLines={1}>{`${owner}/${name}`}</Text>
            <Text style={styles.repoTitle} numberOfLines={1}>{isPr ? 'Pull requests' : 'Issues'}</Text>
          </View>
          {!!token && (
            <Btn style={styles.roundBtn} onPress={onNew}>
              <Ionicons name="add" size={22} color={ic('add')} />
            </Btn>
          )}
        </View>
        <ScrollView contentContainerStyle={styles.repoBody} showsVerticalScrollIndicator={false}>
          <View style={styles.segRow}>
            <Btn style={[styles.seg, state === 'open' && styles.segOn]} onPress={() => setState('open')}>
              <Text style={styles.segText}>{tr('Nyitott')}</Text>
            </Btn>
            <Btn style={[styles.seg, state === 'closed' && styles.segOn]} onPress={() => setState('closed')}>
              <Text style={styles.segText}>{tr(isPr ? 'Lezárt / egyesített' : 'Lezárt')}</Text>
            </Btn>
          </View>
          {!!err && <Text style={styles.errorBanner}>{tr(err)}</Text>}
          {items.map((it) => {
            const merged = !!(it.pull_request && it.pull_request.merged_at);
            const s = isPr
              ? merged
                ? { icon: 'git-merge-outline', color: '#b388ff' }
                : it.state === 'closed'
                ? { icon: 'git-pull-request-outline', color: '#ff6b6b' }
                : { icon: 'git-pull-request-outline', color: it.draft ? '#8a8a8a' : '#4ade80' }
              : it.state === 'closed'
              ? { icon: 'checkmark-circle-outline', color: '#b388ff' }
              : { icon: 'alert-circle-outline', color: '#4ade80' };
            return (
              <Btn key={it.id} style={styles.card} onPress={() => setOpen(it.number)}>
                <View style={styles.cardIcon}>
                  <Ionicons name={s.icon} size={18} color={s.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <AText style={styles.cardTitle} numberOfLines={2}>{it.title}</AText>
                  <View style={styles.metaRow}>
                    <Text style={styles.metaText}>{`#${it.number}  ·  ${(it.user && it.user.login) || 'ghost'}  ·  ${tr(agoStr(it.created_at))}`}</Text>
                    {it.comments > 0 && (
                      <View style={styles.metaItem}>
                        <Ionicons name="chatbubble-outline" size={12} color={C.muted} />
                        <Text style={styles.metaText}>{it.comments}</Text>
                      </View>
                    )}
                  </View>
                </View>
              </Btn>
            );
          })}
          {loading && <ActivityIndicator color={C.muted} style={{ marginVertical: 24 }} />}
          {!loading && !err && items.length === 0 && <Text style={styles.repoNote}>{tr('Nincs itt semmi.')}</Text>}
          {!loading && items.length < total && (
            <Btn style={styles.primaryBtn} onPress={() => load(state, page + 1)}>
              <Text style={styles.primaryBtnText}>{tr('Továbbiak betöltése')}</Text>
            </Btn>
          )}
        </ScrollView>
        {!!open && (
          <ThreadScreen
            target={{ owner, name, number: open }}
            token={token}
            onClose={() => setOpen(null)}
            onChanged={() => load(state, 1)}
          />
        )}
      </View>
    </Modal>
  );
}

function AddMenu({ anchor, onClose, onPick, canPush }) {
  const caps = [];
  if (canPush) {
    caps.push([
      { k: 'file', icon: 'document-text-outline', label: 'Új fájl létrehozása' },
      { k: 'upload', icon: 'cloud-upload-outline', label: 'Fájlok feltöltése' },
      { k: 'folder', icon: 'folder-outline', label: 'Új mappa létrehozása' },
    ]);
  }
  caps.push([
    { k: 'issue', icon: 'alert-circle-outline', label: 'Új issue' },
    { k: 'pr', icon: 'git-pull-request-outline', label: 'Új pull request' },
  ]);
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <View style={[styles.addMenuWrap, { top: anchor ? anchor.y + anchor.h + 6 : 100, right: 14 }]}>
        {caps.map((items, ci) => (
          <View key={ci} style={styles.addMenu}>
            {items.map((it, i) => (
              <Btn
                key={it.k}
                style={[styles.addMenuRow, i === items.length - 1 && { borderBottomWidth: 0 }]}
                onPress={() => onPick(it.k)}
              >
                <Ionicons name={it.icon} size={19} color={ic(it.icon)} />
                <Text style={styles.addMenuText}>{tr(it.label)}</Text>
              </Btn>
            ))}
          </View>
        ))}
      </View>
    </Modal>
  );
}

const MD_STRIP = /^(\s*)(?:[-*+] \[[ xX]\] |[-*+] |\d+\. )/;

function applyMdFormat(text, sel, kind) {
  const len = text.length;
  const clamp = (n) => Math.max(0, Math.min(len, n || 0));
  const a = Math.min(clamp(sel.start), clamp(sel.end));
  const b = Math.max(clamp(sel.start), clamp(sel.end));
  const wrap = (pre, post, ph) => {
    const mid = text.slice(a, b);
    if (mid && text.slice(a - pre.length, a) === pre && text.slice(b, b + post.length) === post) {
      return {
        text: text.slice(0, a - pre.length) + mid + text.slice(b + post.length),
        start: a - pre.length,
        end: b - pre.length,
      };
    }
    const inner = mid || ph;
    return {
      text: text.slice(0, a) + pre + inner + post + text.slice(b),
      start: a + pre.length,
      end: a + pre.length + inner.length,
    };
  };
  const lines = (re, mk) => {
    const ls = text.lastIndexOf('\n', a - 1) + 1;
    const bb = b > a && text[b - 1] === '\n' ? b - 1 : b;
    let le = text.indexOf('\n', bb);
    if (le < 0) le = text.length;
    const block = text.slice(ls, le).split('\n');
    const all = block.every((l) => re.test(l));
    const out = block.map((l, i) => (all ? l.replace(re, '') : mk(l.replace(MD_STRIP, '$1').replace(/^#{1,6} /, ''), i))).join('\n');
    const end = ls + out.length;
    return { text: text.slice(0, ls) + out + text.slice(le), start: a === b ? end : ls, end };
  };
  switch (kind) {
    case 'h':
      return lines(/^#{1,6} /, (l) => `### ${l}`);
    case 'b':
      return wrap('**', '**', tr('félkövér'));
    case 'i':
      return wrap('_', '_', tr('dőlt'));
    case 's':
      return wrap('~~', '~~', tr('szöveg'));
    case 'code':
      return text.slice(a, b).includes('\n') ? wrap('```\n', '\n```', tr('kód')) : wrap('`', '`', tr('kód'));
    case 'link': {
      const label = text.slice(a, b) || tr('szöveg');
      const st = a + 1 + label.length + 2;
      return { text: `${text.slice(0, a)}[${label}](url)${text.slice(b)}`, start: st, end: st + 3 };
    }
    case 'q':
      return lines(/^> /, (l) => `> ${l}`);
    case 'ul':
      return lines(/^- (?!\[[ xX]\] )/, (l) => `- ${l}`);
    case 'ol':
      return lines(/^\d+\. /, (l, i) => `${i + 1}. ${l}`);
    case 'task':
      return lines(/^- \[[ xX]\] /, (l) => `- [ ] ${l}`);
    default:
      return { text, start: a, end: b };
  }
}

const MD_TOOLS = [
  { k: 'h', t: 'H', st: { fontWeight: '800' } },
  { k: 'b', t: 'B', st: { fontWeight: '900' } },
  { k: 'i', t: 'I', st: { fontWeight: '700', paddingHorizontal: 4, includeFontPadding: false, transform: [{ skewX: '-12deg' }] } },
  { k: 's', t: 'S', st: { textDecorationLine: 'line-through', fontWeight: '700' } },
  { k: 'q', t: '\u201C', st: { fontSize: 20, fontWeight: '800', marginTop: 4 } },
  { k: 'code', icon: 'code-slash-outline' },
  { k: 'link', icon: 'link-outline' },
  { k: 'ul', icon: 'list-outline' },
  { k: 'ol', t: '1.', st: { fontWeight: '800' } },
  { k: 'task', icon: 'checkbox-outline' },
];

function MdToolbar({ onFmt }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="always"
      style={styles.mdToolbar}
      contentContainerStyle={{ gap: 6, paddingRight: 6 }}
    >
      {MD_TOOLS.map((b) => (
        <Btn key={b.k} style={styles.mdTool} onPress={() => onFmt(b.k)}>
          {b.icon ? (
            <Ionicons name={b.icon} size={18} color={ic(b.icon)} />
          ) : (
            <Text style={[styles.mdToolText, b.st]}>{b.t}</Text>
          )}
        </Btn>
      ))}
    </ScrollView>
  );
}

const relAssetName = (n) => String(n || '').replace(/\s+/g, '.');
const relImgUrl = (owner, name, tag, fname) =>
  `https://github.com/${owner}/${name}/releases/download/${encodeURIComponent(tag || 'untagged')}/${encodeURIComponent(relAssetName(fname))}`;
const relImgRe = (owner, name, fname) =>
  new RegExp(`https://github\\.com/${escRe(owner)}/${escRe(name)}/releases/download/[^/\\s)]+/${escRe(encodeURIComponent(relAssetName(fname)))}`, 'g');
function fixRelImgs(text, owner, name, tag, files) {
  let out = String(text || '');
  (files || []).forEach((f) => {
    if (f.isImage) out = out.replace(relImgRe(owner, name, f.name), () => relImgUrl(owner, name, tag, f.name));
  });
  return out;
}
function localRelImgs(text, owner, name, files) {
  let out = String(text || '');
  (files || []).forEach((f) => {
    if (f.isImage && f.uri) out = out.replace(relImgRe(owner, name, f.name), () => f.uri);
  });
  return out;
}

function RepoComposer({ kind, rel, isLatest, ctx, owner, name, token, branch, dir, onClose, onDone, onReleased }) {
  const isEdit = kind === 'release' && !!rel;
  const [fname, setFname] = useState('');
  const [content, setContent] = useState('');
  const [msg, setMsg] = useState('');
  const [desc, setDesc] = useState('');
  const [files, setFiles] = useState([]);
  const [tag, setTag] = useState(isEdit ? rel.tag_name || '' : '');
  const [title, setTitle] = useState(isEdit ? rel.name || '' : '');
  const [notes, setNotes] = useState(isEdit ? rel.body || '' : '');
  const [pre, setPre] = useState(isEdit ? !!rel.prerelease : false);
  const [latest, setLatest] = useState(isEdit ? !!isLatest : true);
  const [assets, setAssets] = useState(isEdit ? rel.assets || [] : []);
  const [mode, setMode] = useState('write');
  const [sel, setSel] = useState({ start: 0, end: 0 });
  const [forceSel, setForceSel] = useState(null);
  const notesRef = useRef(null);
  const histNotes = useTextHistory(notes, setNotes);
  const histContent = useTextHistory(content, setContent);
  const hist = kind === 'release' ? histNotes : kind === 'file' ? histContent : null;
  const assetsChanged = useRef(false);
  const [tags, setTags] = useState([]);
  const [busy, setBusy] = useState('');
  const [progress, setProgress] = useState('');
  const [err, setErr] = useState('');
  const created = useRef(null);
  const uploaded = useRef(new Set());
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const autosave = kind === 'release' && (!isEdit || !!rel.draft);
  const [draftId, setDraftId] = useState(isEdit && rel.draft ? rel.id : null);
  const [saveSt, setSaveSt] = useState('');
  const [fstate, setFstate] = useState({});
  const jobs = useRef({});
  const gate = useRef({ n: 0, q: [] });
  const saveSeq = useRef(Promise.resolve());
  const touched = useRef(false);
  const lastSaved = useRef(isEdit && rel.draft ? JSON.stringify([rel.tag_name || '', rel.name || '', rel.body || '', !!rel.prerelease]) : '');
  const formRef = useRef({});
  formRef.current = { tag, title, notes, pre };
  const filesRef = useRef([]);
  filesRef.current = files;
  const busyRef = useRef('');
  busyRef.current = busy;

  const acquire = () =>
    new Promise((res) => {
      const g = gate.current;
      if (g.n < 3) {
        g.n++;
        res();
      } else g.q.push(res);
    });
  const releaseSlot = () => {
    const g = gate.current;
    const nx = g.q.shift();
    if (nx) nx();
    else g.n--;
  };
  const enqueue = (fn) => {
    const p = saveSeq.current.then(() => fn());
    saveSeq.current = p.catch(() => {});
    return p;
  };

  const syncDraft = () =>
    enqueue(async () => {
      const f = formRef.current;
      const t = f.tag.trim();
      if (!t || /\s/.test(t)) return;
      const sig = JSON.stringify([t, f.title, f.notes, f.pre]);
      const cur = isEdit ? rel : created.current;
      if (cur && sig === lastSaved.current) return;
      if (alive.current) setSaveSt('saving');
      try {
        const body = { tag_name: t, name: f.title.trim() || t, body: fixRelImgs(f.notes, owner, name, t, filesRef.current), prerelease: f.pre, draft: true };
        if (!cur) {
          const r = await ghSend('POST', `/repos/${owner}/${name}/releases`, token, {
            ...body,
            ...(branch ? { target_commitish: branch } : {}),
          });
          created.current = r;
          if (alive.current) setDraftId(r.id);
        } else {
          await ghSend('PATCH', `/repos/${owner}/${name}/releases/${cur.id}`, token, body);
        }
        lastSaved.current = sig;
        touched.current = true;
        if (alive.current) setSaveSt('saved');
      } catch (e) {
        if (alive.current) setSaveSt(e && e.status === 422 ? 'dup' : 'err');
        throw e;
      }
    });

  useEffect(() => {
    if (!autosave) return undefined;
    const h = setTimeout(() => {
      if (!busyRef.current) syncDraft().catch(() => {});
    }, 1200);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tag, title, notes, pre]);

  const uploadOne = (f, relId) => {
    const key = f.uri;
    const ex = jobs.current[key];
    if (ex) return ex.promise;
    const job = { task: null, assetId: null, removed: false, running: false, last: 0, promise: null };
    jobs.current[key] = job;
    const upd = (p) => {
      if (alive.current && jobs.current[key] === job) setFstate((st) => ({ ...st, [key]: { ...(st[key] || {}), ...p } }));
    };
    job.promise = (async () => {
      await acquire();
      try {
        if (job.removed) return;
        job.running = true;
        upd({ st: 'up', pct: 0 });
        const a = await uploadAsset(
          owner,
          name,
          token,
          relId,
          f,
          (p) => {
            if (p - job.last >= 0.02 || p >= 1) {
              job.last = p;
              upd({ pct: p });
            }
          },
          (t) => {
            job.task = t;
          }
        );
        job.assetId = a && a.id;
        if (job.removed) {
          if (job.assetId) ghDelete(`/repos/${owner}/${name}/releases/assets/${job.assetId}`, token).catch(() => {});
          return;
        }
        uploaded.current.add(key);
        touched.current = true;
        upd({ st: 'done', pct: 1 });
        if (alive.current) setProgress(`${tr('Feltöltés')} ${uploaded.current.size}/${filesRef.current.length}…`);
      } catch (e) {
        if (jobs.current[key] === job) delete jobs.current[key];
        if (e && e.cancelled) {
          upd({ st: 'wait', pct: 0 });
          return;
        }
        upd({ st: 'err', pct: 0 });
        throw e;
      } finally {
        job.running = false;
        releaseSlot();
      }
    })();
    return job.promise;
  };

  const startUploads = () => {
    const t = isEdit ? rel : created.current;
    if (!t) return Promise.resolve();
    return Promise.all(filesRef.current.filter((f) => !uploaded.current.has(f.uri)).map((f) => uploadOne(f, t.id)));
  };

  useEffect(() => {
    if (!autosave || !draftId) return;
    startUploads().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files, draftId]);

  const dropJob = (f) => {
    const j = jobs.current[f.uri];
    if (j) {
      j.removed = true;
      if (j.task && j.task.cancelAsync) Promise.resolve(j.task.cancelAsync()).catch(() => {});
      if (j.assetId) ghDelete(`/repos/${owner}/${name}/releases/assets/${j.assetId}`, token).catch(() => {});
      delete jobs.current[f.uri];
    }
    uploaded.current.delete(f.uri);
    setFstate((st) => {
      const n = { ...st };
      delete n[f.uri];
      return n;
    });
  };
  const removeFile = (f) => {
    dropJob(f);
    setFiles((x) => x.filter((y) => y !== f));
  };

  useEffect(() => {
    if (kind !== 'release') return;
    ghGet(`/repos/${owner}/${name}/tags?per_page=12`, token)
      .then((d) => alive.current && setTags(Array.isArray(d) ? d.map((t) => t.name) : []))
      .catch(() => {});
  }, [kind, owner, name, token]);

  const dirty = isEdit
    ? tag !== (rel.tag_name || '') ||
      title !== (rel.name || '') ||
      notes !== (rel.body || '') ||
      pre !== !!rel.prerelease ||
      files.length > 0
    : !!(fname || content || msg || desc || files.length || tag || title || notes);
  const finish = () => {
    if (kind === 'release' && !isEdit && created.current) return onReleased(created.current);
    if (isEdit && (assetsChanged.current || touched.current)) return onReleased(rel);
    return onClose();
  };
  const askDiscard = () =>
    appAlert(tr('Elveted a módosításokat?'), tr('A nem mentett változtatások elvesznek.'), [
      { text: tr('Mégse'), style: 'cancel' },
      { text: tr('Elvetés'), style: 'destructive', onPress: finish },
    ]);
  const close = async () => {
    if (busy) return;
    const t = tag.trim();
    if (autosave && t && !/\s/.test(t)) {
      const leave = async () => {
        setBusy('close');
        Object.values(jobs.current).forEach((j) => {
          if (j.running && j.task && j.task.cancelAsync) Promise.resolve(j.task.cancelAsync()).catch(() => {});
        });
        try {
          await syncDraft();
        } catch (e) {}
        if (alive.current) setBusy('');
        if (!isEdit && !created.current && dirty) askDiscard();
        else finish();
      };
      if (Object.values(jobs.current).some((j) => j.running)) {
        appAlert(tr('Feltöltés folyamatban'), tr('Ha most kilépsz, a még fel nem töltött fájlokat később újra ki kell választanod. A piszkozat megmarad.'), [
          { text: tr('Maradok'), style: 'cancel' },
          { text: tr('Kilépek'), onPress: leave },
        ]);
      } else await leave();
      return;
    }
    if (dirty) askDiscard();
    else finish();
  };

  const pick = (images) => async () => {
    setErr('');
    try {
      const picked = images === true ? await pickImages() : await pickFiles();
      if (!picked.length) return;
      const max = kind === 'release' ? RELEASE_FILE_MAX : UPLOAD_FILE_MAX;
      let skipped = false;
      let dup = false;
      let next = files.slice();
      picked.forEach((p) => {
        if (p.size > max) {
          skipped = true;
          return;
        }
        if (isEdit && assets.some((a) => a.name === p.name)) {
          dup = true;
          return;
        }
        const i = next.findIndex((x) => x.name === p.name);
        if (i >= 0) {
          dropJob(next[i]);
          next[i] = p;
        } else next.push(p);
      });
      if (kind === 'upload' && next.length > UPLOAD_FILES_MAX) {
        next = next.slice(0, UPLOAD_FILES_MAX);
        skipped = true;
      }
      setFiles(next);
      if (images === true && kind === 'release') {
        const ok = picked.filter((p) => p.size <= max && !(isEdit && assets.some((a) => a.name === p.name)));
        if (ok.length) {
          const md = ok.map((p) => `![${p.name.replace(/\.[^.]+$/, '')}](${relImgUrl(owner, name, tag.trim(), p.name)})`).join('\n\n');
          const at = Math.min(notes.length, Math.max(0, sel.end || 0));
          const pre1 = notes.slice(0, at);
          const post1 = notes.slice(at);
          const ins = `${pre1 && !pre1.endsWith('\n\n') ? (pre1.endsWith('\n') ? '\n' : '\n\n') : ''}${md}${post1 && !post1.startsWith('\n') ? '\n\n' : ''}`;
          const nt = pre1 + ins + post1;
          const caret = pre1.length + ins.length;
          histNotes.mark();
          setNotes(nt);
          setSel({ start: caret, end: caret });
          setForceSel({ start: caret, end: caret });
          setTimeout(() => alive.current && setForceSel(null), 200);
        }
      }
      if (skipped) setErr('Egy vagy több fájl túl nagy (vagy túl sok a fájl), ezeket kihagytam.');
      else if (dup) setErr('Ilyen nevű fájl már csatolva van a kiadáshoz. Töröld előbb a régit.');
    } catch (e) {
      setErr(
        e && e.message === 'nopicker'
          ? 'Fájlok kiválasztásához telepítsd az expo-document-picker csomagot.'
          : e && e.message === 'noimgpicker'
          ? 'Képek kiválasztásához telepítsd az expo-image-picker csomagot.'
          : e && e.message === 'noperm'
          ? 'Nincs engedély a fotókhoz. Engedélyezd a beállításokban.'
          : images === true
          ? 'Nem sikerült a képek kiválasztása.'
          : 'Nem sikerült a fájlok kiválasztása.'
      );
    }
  };

  const defMsg =
    kind === 'file'
      ? `Create ${fname.trim() || 'new file'}`
      : kind === 'folder'
      ? `Create ${fname.trim() || 'new'} folder`
      : 'Add files via upload';

  const commit = async () => {
    if (busy) return;
    setErr('');
    const message = (msg.trim() || defMsg) + (desc.trim() ? `\n\n${desc.trim()}` : '');
    const n = fname.trim();
    if (kind === 'upload' && !files.length) {
      setErr('Válassz ki legalább egy fájlt.');
      return;
    }
    if (kind !== 'upload') {
      if (!n) {
        setErr(kind === 'file' ? 'Adj meg egy fájlnevet.' : 'Adj meg egy mappanevet.');
        return;
      }
      if (!validPath(n)) {
        setErr('Érvénytelen név (nem lehet üres, . vagy .. rész, és nem kezdődhet vagy végződhet /-rel).');
        return;
      }
    }
    setBusy('commit');
    try {
      if (kind === 'upload') {
        await commitFiles(
          owner,
          name,
          token,
          branch,
          files.map((f) => ({ path: joinPath(dir, f.name), uri: f.uri })),
          message,
          (i, t) => alive.current && setProgress(`${tr('Feltöltés')} ${i}/${t}…`)
        );
      } else if (kind === 'folder') {
        await putNew(owner, name, token, branch, joinPath(dir, `${n}/.gitkeep`), '', message);
      } else {
        await putNew(owner, name, token, branch, joinPath(dir, n), toBase64(content), message);
      }
      if (alive.current) setBusy('');
      onDone();
    } catch (e) {
      if (alive.current) {
        setErr(commitErr(e));
        setBusy('');
        setProgress('');
      }
    }
  };

  const genNotes = async () => {
    if (busy) return;
    const t = tag.trim();
    if (!t) {
      setErr('Adj meg egy taget.');
      return;
    }
    setErr('');
    setBusy('notes');
    try {
      const r = await ghSend('POST', `/repos/${owner}/${name}/releases/generate-notes`, token, {
        tag_name: t,
        ...(branch ? { target_commitish: branch } : {}),
      });
      if (!alive.current) return;
      if (r && r.name && !title.trim()) setTitle(r.name);
      if (r && r.body) {
        histNotes.mark();
        setNotes(r.body);
      }
    } catch (e) {
      if (alive.current) setErr('Nem sikerült a jegyzetek generálása.');
    } finally {
      if (alive.current) setBusy('');
    }
  };

  const release = async (asDraft) => {
    if (busy) return;
    const t = tag.trim();
    if (!t) {
      setErr('Adj meg egy taget.');
      return;
    }
    if (/\s/.test(t)) {
      setErr('A tag nem tartalmazhat szóközt.');
      return;
    }
    setErr('');
    setBusy(asDraft ? 'draft' : 'publish');
    const makeLatest = latest && !pre ? 'true' : 'false';
    let stage = 'save';
    try {
      await syncDraft();
      let r = created.current;
      stage = 'upload';
      await startUploads();
      if (!asDraft) {
        stage = 'publish';
        r = await ghSend('PATCH', `/repos/${owner}/${name}/releases/${r.id}`, token, {
          draft: false,
          prerelease: pre,
          make_latest: makeLatest,
        });
      }
      if (alive.current) setBusy('');
      onReleased(r);
    } catch (e) {
      if (alive.current) {
        const code = e && e.status ? 'HTTP ' + e.status : (e && e.message) || 'ismeretlen hiba';
        setErr(
          stage === 'upload'
            ? `A kiadás piszkozatként létrejött, de egy fájl feltöltése nem sikerült (${code}). Próbáld újra.`
            : stage === 'publish'
            ? e && e.status === 422
              ? 'Ilyen tagű kiadás már létezik, vagy érvénytelen a tag. A piszkozat megmaradt.'
              : `Nem sikerült közzétenni (${code}). A piszkozat megmaradt.`
            : e && e.status === 422
            ? 'Ilyen tagű kiadás már létezik, vagy érvénytelen a tag.'
            : e && (e.status === 403 || e.status === 404)
            ? NO_WRITE
            : 'Nem sikerült menteni. Ellenőrizd az internetkapcsolatot.'
        );
        setBusy('');
        setProgress('');
      }
    }
  };

  const applyFormat = (k) => {
    histNotes.mark();
    const r = applyMdFormat(notes, sel, k);
    setNotes(r.text);
    setSel({ start: r.start, end: r.end });
    setForceSel({ start: r.start, end: r.end });
    setTimeout(() => alive.current && setForceSel(null), 200);
    if (notesRef.current && notesRef.current.focus) notesRef.current.focus();
  };

  const saveEdit = async (publish) => {
    if (busy) return;
    const t = tag.trim();
    if (!t) {
      setErr('Adj meg egy taget.');
      return;
    }
    if (/\s/.test(t)) {
      setErr('A tag nem tartalmazhat szóközt.');
      return;
    }
    if (files.some((f) => assets.some((a) => a.name === f.name))) {
      setErr('Ilyen nevű fájl már csatolva van a kiadáshoz. Töröld előbb a régit.');
      return;
    }
    setErr('');
    setBusy(publish ? 'publish' : 'draft');
    const wasDraft = !!rel.draft;
    const makeLatest = latest && !pre ? 'true' : 'false';
    const relPath = `/repos/${owner}/${name}/releases/${rel.id}`;
    let patched = false;
    try {
      let cur = await ghSend('PATCH', relPath, token, {
        tag_name: t,
        name: title.trim() || t,
        body: fixRelImgs(notes, owner, name, t, filesRef.current),
        prerelease: pre,
        ...(wasDraft ? { draft: true } : { make_latest: makeLatest }),
      });
      patched = true;
      lastSaved.current = JSON.stringify([t, title, notes, pre]);
      await startUploads();
      if (wasDraft && publish) {
        cur = await ghSend('PATCH', relPath, token, { draft: false, prerelease: pre, make_latest: makeLatest });
      }
      if (alive.current) setBusy('');
      onReleased(cur);
    } catch (e) {
      if (alive.current) {
        setErr(
          patched
            ? `A módosítások mentve, de egy fájl feltöltése nem sikerült (${e && e.status ? 'HTTP ' + e.status : (e && e.message) || 'ismeretlen hiba'}). Próbáld újra.`
            : e && e.status === 422
            ? 'Ilyen tagű kiadás már létezik, vagy érvénytelen a tag.'
            : commitErr(e)
        );
        setBusy('');
        setProgress('');
      }
    }
  };

  const delAsset = (a) => {
    if (busy) return;
    appAlert(tr('Fájl törlése?'), a.name, [
      { text: tr('Mégse'), style: 'cancel' },
      {
        text: tr('Törlés'),
        style: 'destructive',
        onPress: async () => {
          try {
            await ghDelete(`/repos/${owner}/${name}/releases/assets/${a.id}`, token);
            assetsChanged.current = true;
            if (alive.current) setAssets((x) => x.filter((y) => y.id !== a.id));
          } catch (e) {
            if (alive.current) setErr(commitErr(e));
          }
        },
      },
    ]);
  };

  const delRelease = () => {
    if (busy) return;
    appAlert(tr('Kiadás törlése?'), tr('A kiadás véglegesen törlődik. A tag megmarad.'), [
      { text: tr('Mégse'), style: 'cancel' },
      {
        text: tr('Törlés'),
        style: 'destructive',
        onPress: async () => {
          setErr('');
          setBusy('delete');
          try {
            await ghDelete(`/repos/${owner}/${name}/releases/${rel.id}`, token);
            if (alive.current) setBusy('');
            onReleased(null);
          } catch (e) {
            if (alive.current) {
              setErr(commitErr(e));
              setBusy('');
            }
          }
        },
      },
    ]);
  };

  const heading = {
    file: 'Új fájl',
    folder: 'Új mappa',
    upload: 'Fájlok feltöltése',
    release: isEdit ? 'Kiadás szerkesztése' : 'Új kiadás',
  }[kind];

  const fileRows = files.map((f) => {
    const fs = fstate[f.uri];
    return (
      <View key={f.uri} style={styles.cmpFile}>
        {f.isImage || /^image\//.test(f.mime || '') ? (
          <Image source={{ uri: f.uri }} style={styles.cmpThumb} />
        ) : (
          <Ionicons name="document-outline" size={18} color={ic('document-outline')} />
        )}
        <Text style={styles.fileName} numberOfLines={1}>{f.name}</Text>
        {!!fs && fs.st === 'up' && <Text style={[styles.relAssetSize, { color: '#4ade80' }]}>{`${Math.round((fs.pct || 0) * 100)}%`}</Text>}
        {!!fs && fs.st === 'done' && <Ionicons name="checkmark-circle" size={16} color="#4ade80" />}
        {!!fs && fs.st === 'err' && <Text style={[styles.relAssetSize, { color: '#ff6b6b' }]}>{tr('hiba')}</Text>}
        {!!f.size && <Text style={styles.relAssetSize}>{fmtSize(f.size)}</Text>}
        <Btn style={styles.miniBtn} onPress={() => removeFile(f)}>
          <Ionicons name="close" size={16} color={ic('close')} />
        </Btn>
      </View>
    );
  });

  const dropBox = (label, hint) => (
    <Btn style={styles.cmpDrop} onPress={pick(false)}>
      <Ionicons name="cloud-upload-outline" size={30} color={ic('cloud-upload-outline')} />
      <Text style={styles.cmpDropText}>{tr(label)}</Text>
      {!!hint && <Text style={styles.cmpDropHint}>{tr(hint)}</Text>}
    </Btn>
  );

  const relPickRow = (
    <View style={styles.cmpPickRow}>
      <Btn style={[styles.cmpDrop, styles.cmpPickBtn]} onPress={pick(false)}>
        <Ionicons name="document-attach-outline" size={28} color={ic('document-attach-outline')} />
        <Text style={styles.cmpDropText}>{tr('Fájlok')}</Text>
      </Btn>
      <Btn style={[styles.cmpDrop, styles.cmpPickBtn]} onPress={pick(true)}>
        <Ionicons name="image-outline" size={28} color={ic('image-outline')} />
        <Text style={styles.cmpDropText}>{tr('Képek')}</Text>
      </Btn>
    </View>
  );

  const commitBox = (
    <View style={styles.cmpCommit}>
      <Text style={styles.cmpCommitTitle}>{tr('Commit változtatások')}</Text>
      <TextInput
        style={styles.commitInput}
        value={msg}
        onChangeText={setMsg}
        placeholder={defMsg}
        placeholderTextColor={C.dim}
      />
      <TextInput
        style={[styles.commitInput, { minHeight: 74, textAlignVertical: 'top' }]}
        value={desc}
        onChangeText={setDesc}
        placeholder={tr('Bővebb leírás (nem kötelező)')}
        placeholderTextColor={C.dim}
        multiline
      />
      <View style={styles.cmpBranch}>
        <Ionicons name="git-branch-outline" size={15} color={ic('git-branch-outline')} />
        <Text style={styles.cmpBranchText} numberOfLines={1}>
          {tr('Commit közvetlenül ide:')} {branch}
        </Text>
      </View>
      <Btn style={[styles.cmpGreen, !!busy && { opacity: 0.6 }]} onPress={commit}>
        {busy === 'commit' ? (
          <View style={styles.rowCenter}>
            <ActivityIndicator size="small" color="#fff" />
            {!!progress && <Text style={[styles.cmpGreenText, { marginLeft: 8 }]}>{progress}</Text>}
          </View>
        ) : (
          <Text style={styles.cmpGreenText}>{tr('Commit változtatások')}</Text>
        )}
      </Btn>
    </View>
  );

  return (
    <Modal animationType="slide" onRequestClose={close} statusBarTranslucent>
      <View style={styles.repoWrap}>
        <View style={styles.repoHead}>
          <Btn style={styles.roundBtn} onPress={close}>
            <Ionicons name="close" size={21} color={ic('close')} />
          </Btn>
          <View style={{ flex: 1 }}>
            <Text style={styles.repoOver} numberOfLines={1}>{`${owner}/${name}${dir ? `/${dir}` : ''}`}</Text>
            <Text style={styles.repoTitle} numberOfLines={1}>{tr(heading)}</Text>
          </View>
          {hist && <HistoryBtns h={hist} />}
        </View>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.repoBody} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {(kind === 'file' || kind === 'folder') && (
              <View>
                <Text style={styles.editLabel}>{tr(kind === 'file' ? 'Fájl neve' : 'Mappa neve')}</Text>
                <View style={styles.cmpPathRow}>
                  <Text style={styles.cmpPathPrefix} numberOfLines={1}>{`${name}/${dir ? `${dir}/` : ''}`}</Text>
                  <TextInput
                    style={styles.cmpPathInput}
                    value={fname}
                    onChangeText={setFname}
                    placeholder={kind === 'file' ? 'index.js' : 'src'}
                    placeholderTextColor={C.dim}
                    autoCapitalize="none"
                    autoCorrect={false}
                    spellCheck={false}
                    autoFocus
                  />
                </View>
                {kind === 'folder' && (
                  <Text style={styles.cmpHint}>{tr('A GitHub nem tárol üres mappát, ezért egy .gitkeep fájl kerül bele.')}</Text>
                )}
                {kind === 'file' && (
                  <View>
                    <Text style={styles.editLabel}>{tr('Tartalom')}</Text>
                    <TextInput
                      style={[styles.editInput, { minHeight: 240 }]}
                      value={content}
                      onChangeText={setContent}
                      multiline
                      scrollEnabled={false}
                      autoCapitalize="none"
                      autoCorrect={false}
                      spellCheck={false}
                      textAlignVertical="top"
                    />
                  </View>
                )}
              </View>
            )}

            {kind === 'upload' && (
              <View>
                {dropBox('Koppints a fájlok kiválasztásához', 'Legfeljebb 100 fájl, egyenként legfeljebb 25 MB.')}
                {files.length > 0 && <View style={styles.fileList}>{fileRows}</View>}
              </View>
            )}

            {kind === 'release' ? (
              <View>
                <Text style={styles.editLabel}>{tr('Tag')}</Text>
                <TextInput
                  style={styles.commitInput}
                  value={tag}
                  onChangeText={setTag}
                  placeholder="v1.0.0"
                  placeholderTextColor={C.dim}
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  autoFocus={!isEdit}
                />
                {tags.length > 0 && (
                  <View style={styles.cmpChips}>
                    {tags.map((t) => (
                      <Btn key={t} style={[styles.seg, tag === t && styles.segOn]} onPress={() => setTag(t)}>
                        <Text style={styles.segText}>{t}</Text>
                      </Btn>
                    ))}
                  </View>
                )}
                <Text style={styles.cmpHint}>
                  {tr('Ha a tag még nem létezik, közzétételkor létrejön ezen az ágon:')} {branch}
                </Text>

                <Text style={[styles.editLabel, { marginTop: 14 }]}>{tr('Kiadás címe')}</Text>
                <TextInput
                  style={styles.commitInput}
                  value={title}
                  onChangeText={setTitle}
                  placeholder={tag.trim() || tr('Kiadás címe')}
                  placeholderTextColor={C.dim}
                />

                <View style={styles.cmpLabelRow}>
                  <Text style={[styles.editLabel, { flex: 1, marginBottom: 0 }]}>{tr('Leírás')}</Text>
                  <Btn style={[styles.cmpLink, busy === 'notes' && { opacity: 0.5 }]} onPress={genNotes}>
                    {busy === 'notes' ? (
                      <ActivityIndicator size="small" color={C.muted} />
                    ) : (
                      <Text style={styles.cmpLinkText}>{tr('Kiadási jegyzetek generálása')}</Text>
                    )}
                  </Btn>
                </View>
                <View style={styles.mdTabRow}>
                  <Btn style={[styles.seg, mode === 'write' && styles.segOn]} onPress={() => setMode('write')}>
                    <Text style={styles.segText}>{tr('Írás')}</Text>
                  </Btn>
                  <Btn
                    style={[styles.seg, mode === 'preview' && styles.segOn]}
                    onPress={() => {
                      setSel({ start: notes.length, end: notes.length });
                      setMode('preview');
                    }}
                  >
                    <Text style={styles.segText}>{tr('Előnézet')}</Text>
                  </Btn>
                </View>
                {mode === 'write' ? (
                  <View>
                    <MdToolbar onFmt={applyFormat} />
                    <TextInput
                      ref={notesRef}
                      style={[styles.editInput, { minHeight: 160, marginTop: 6 }]}
                      value={notes}
                      onChangeText={setNotes}
                      selection={forceSel || undefined}
                      onSelectionChange={(e) => setSel(e.nativeEvent.selection)}
                      placeholder={tr('Mi változott ebben a kiadásban?')}
                      placeholderTextColor={C.dim}
                      multiline
                      scrollEnabled={false}
                      textAlignVertical="top"
                    />
                  </View>
                ) : (
                  <View style={[styles.relNotes, { minHeight: 160, marginTop: 6 }]}>
                    {notes.trim() ? (
                      <MiniMd text={localRelImgs(notes, owner, name, files)} ctx={ctx} />
                    ) : (
                      <Text style={styles.repoNote}>{tr('Nincs mit előnézni.')}</Text>
                    )}
                  </View>
                )}

                {isEdit && assets.length > 0 && (
                  <View>
                    <Text style={[styles.editLabel, { marginTop: 14 }]}>{tr('Csatolt fájlok')}</Text>
                    <View style={styles.fileList}>
                      {assets.map((a) => (
                        <View key={`a${a.id}`} style={styles.cmpFile}>
                          <Ionicons name="cube-outline" size={18} color={ic('cube-outline')} />
                          <Text style={styles.fileName} numberOfLines={1}>{a.name}</Text>
                          <Text style={styles.relAssetSize}>{fmtSize(a.size || 0)}</Text>
                          <Btn style={styles.miniBtn} onPress={() => delAsset(a)}>
                            <Ionicons name="trash-outline" size={16} color={ic('trash-outline')} />
                          </Btn>
                        </View>
                      ))}
                    </View>
                  </View>
                )}
                <Text style={[styles.editLabel, { marginTop: 14 }]}>{tr('Fájlok csatolása')}</Text>
                {relPickRow}
                {files.length > 0 && <View style={styles.fileList}>{fileRows}</View>}
                {autosave && (
                  <Text style={styles.cmpHint}>
                    {tr(
                      saveSt === 'saving'
                        ? 'Piszkozat mentése…'
                        : saveSt === 'dup'
                        ? 'Ilyen tagű kiadás már létezik, a piszkozat nem mentődött.'
                        : saveSt === 'err'
                        ? 'A piszkozat automatikus mentése nem sikerült.'
                        : saveSt === 'saved' || draftId
                        ? 'Piszkozat automatikusan mentve'
                        : 'A piszkozat automatikusan mentődik, amint megadsz egy taget.'
                    )}
                  </Text>
                )}

                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel}>{tr('Előzetes kiadás')}</Text>
                  <FluidSwitch
                    value={pre}
                    onValueChange={(v) => {
                      setPre(v);
                      if (v) setLatest(false);
                    }}
                    trackColor={{ false: C.grayHi, true: '#4ade80' }}
                    thumbColor={C.text}
                  />
                </View>
                <View style={styles.switchRow}>
                  <Text style={[styles.switchLabel, pre && { opacity: 0.4 }]}>{tr('Legújabb kiadás')}</Text>
                  <FluidSwitch
                    value={latest && !pre}
                    disabled={pre}
                    onValueChange={setLatest}
                    trackColor={{ false: C.grayHi, true: '#4ade80' }}
                    thumbColor={C.text}
                  />
                </View>

                {!!err && <Text style={styles.formError}>{tr(err)}</Text>}
                {isEdit ? (
                  <View>
                    <Btn style={[styles.cmpGreen, { marginTop: 20 }, !!busy && { opacity: 0.6 }]} onPress={() => saveEdit(true)}>
                      {busy === 'publish' ? (
                        <View style={styles.rowCenter}>
                          <ActivityIndicator size="small" color="#fff" />
                          {!!progress && <Text style={[styles.cmpGreenText, { marginLeft: 8 }]}>{progress}</Text>}
                        </View>
                      ) : (
                        <Text style={styles.cmpGreenText}>{tr(rel.draft ? 'Kiadás közzététele' : 'Módosítások mentése')}</Text>
                      )}
                    </Btn>
                    {!!rel.draft && (
                      <Btn style={[styles.cmpGhost, !!busy && { opacity: 0.6 }]} onPress={() => saveEdit(false)}>
                        {busy === 'draft' ? (
                          <ActivityIndicator size="small" color={C.muted} />
                        ) : (
                          <Text style={styles.cmpGhostText}>{tr('Piszkozat mentése')}</Text>
                        )}
                      </Btn>
                    )}
                    <Btn style={[styles.cmpDanger, !!busy && { opacity: 0.6 }]} onPress={delRelease}>
                      {busy === 'delete' ? (
                        <ActivityIndicator size="small" color="#ff6b6b" />
                      ) : (
                        <Text style={styles.cmpDangerText}>{tr('Kiadás törlése')}</Text>
                      )}
                    </Btn>
                  </View>
                ) : (
                  <View>
                    <Btn style={[styles.cmpGreen, { marginTop: 20 }, !!busy && { opacity: 0.6 }]} onPress={() => release(false)}>
                      {busy === 'publish' ? (
                        <View style={styles.rowCenter}>
                          <ActivityIndicator size="small" color="#fff" />
                          {!!progress && <Text style={[styles.cmpGreenText, { marginLeft: 8 }]}>{progress}</Text>}
                        </View>
                      ) : (
                        <Text style={styles.cmpGreenText}>{tr('Kiadás közzététele')}</Text>
                      )}
                    </Btn>
                    <Btn style={[styles.cmpGhost, !!busy && { opacity: 0.6 }]} onPress={() => release(true)}>
                      {busy === 'draft' ? (
                        <ActivityIndicator size="small" color={C.muted} />
                      ) : (
                        <Text style={styles.cmpGhostText}>{tr('Piszkozat mentése')}</Text>
                      )}
                    </Btn>
                  </View>
                )}
              </View>
            ) : (
              <View>
                {!!err && <Text style={styles.formError}>{tr(err)}</Text>}
                {commitBox}
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

function OwnerScreen({ login, token, starredSet, onToggleStar, onClose }) {
  const [user, setUser] = useState(null);
  const [repos, setRepos] = useState([]);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null);
  const alive = useRef(true);
  const PER = 30;

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const fetchPage = useCallback(
    async (u, p) => {
      const base =
        u.type === 'Organization'
          ? `/orgs/${encodeURIComponent(u.login)}/repos?type=public`
          : `/users/${encodeURIComponent(u.login)}/repos?type=owner`;
      const d = await ghGet(`${base}&sort=pushed&per_page=${PER}&page=${p}`, token);
      return Array.isArray(d) ? d : [];
    },
    [token]
  );

  useEffect(() => {
    let ok = true;
    setLoading(true);
    setError('');
    (async () => {
      try {
        const u = await ghGet(`/users/${encodeURIComponent(login)}`, token);
        if (!ok) return;
        setUser(u);
        const list = await fetchPage(u, 1);
        if (!ok) return;
        setRepos(list);
        setPage(1);
        setMore(list.length === PER);
      } catch (e) {
        if (ok) setError(errText(e));
      } finally {
        if (ok) setLoading(false);
      }
    })();
    return () => {
      ok = false;
    };
  }, [login, token, fetchPage]);

  const loadMore = async () => {
    if (!user || loadingMore) return;
    setLoadingMore(true);
    try {
      const list = await fetchPage(user, page + 1);
      if (!alive.current) return;
      setRepos((r) => r.concat(list));
      setPage(page + 1);
      setMore(list.length === PER);
    } catch (e) {
      if (alive.current) setError(errText(e));
    } finally {
      if (alive.current) setLoadingMore(false);
    }
  };

  const toRepo = (r) => ({
    id: String(r.id),
    owner: (r.owner && r.owner.login) || login,
    name: r.name,
    desc: r.description || '',
    lang: r.language || '–',
    stars: r.stargazers_count || 0,
    forks: r.forks_count || 0,
    updated: fmtDate(r.pushed_at || r.updated_at),
    isPrivate: !!r.private,
    url: r.html_url,
  });

  const profileUrl = (user && user.html_url) || `https://github.com/${login}`;
  const site = user && user.blog ? (/^https?:\/\//i.test(user.blog) ? user.blog : `https://${user.blog}`) : '';

  return (
    <Modal animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.repoWrap}>
        <View style={styles.repoHead}>
          <Btn style={styles.roundBtn} onPress={onClose}>
            <Ionicons name="arrow-back" size={20} color={ic('arrow-back')} />
          </Btn>
          <View style={{ flex: 1 }}>
            <Text style={styles.repoOver} numberOfLines={1}>
              {user && user.type === 'Organization' ? tr('Szervezet') : 'GitHub'}
            </Text>
            <Text style={styles.repoTitle} numberOfLines={1}>{login}</Text>
          </View>
          <Btn style={styles.roundBtn} onPress={() => openExternal(profileUrl)}>
            <Ionicons name="open-outline" size={19} color={ic('open-outline')} />
          </Btn>
        </View>

        <ScrollView contentContainerStyle={styles.repoBody} showsVerticalScrollIndicator={false}>
          {loading && <ActivityIndicator color={C.muted} style={{ marginVertical: 24 }} />}
          {!!error && <EmptyText>{error}</EmptyText>}

          {!!user && (
            <View>
              <View style={styles.profileHead}>
                <View style={styles.bigAvatar}>
                  {user.avatar_url ? (
                    <Image source={{ uri: user.avatar_url }} style={styles.bigAvatarImg} />
                  ) : (
                    <Text style={styles.bigAvatarText}>{String(login)[0].toUpperCase()}</Text>
                  )}
                </View>
                <Text style={styles.profileName}>{user.name || user.login}</Text>
                <Text style={styles.profileLogin}>@{user.login}</Text>
                {!!user.bio && <AText style={styles.ownerBio}>{user.bio}</AText>}
                {!!user.company && (
                  <View style={styles.ownerMetaRow}>
                    <Ionicons name="business-outline" size={14} color={ic('business-outline')} />
                    <Text style={styles.ownerMetaText}>{user.company}</Text>
                  </View>
                )}
                {!!user.location && (
                  <View style={styles.ownerMetaRow}>
                    <Ionicons name="location-outline" size={14} color={ic('location-outline')} />
                    <Text style={styles.ownerMetaText}>{user.location}</Text>
                  </View>
                )}
                {!!site && (
                  <Btn style={styles.ownerMetaRow} onPress={() => Linking.openURL(site).catch(() => {})}>
                    <Ionicons name="link-outline" size={14} color={ic('link-outline')} />
                    <Text style={[styles.ownerMetaText, { color: '#4da3ff' }]} numberOfLines={1}>{user.blog}</Text>
                  </Btn>
                )}
              </View>

              <View style={styles.statBoxes}>
                {[
                  { n: fmt(user.public_repos || 0), l: 'Repó' },
                  { n: fmt(user.followers || 0), l: 'Követő' },
                  ...(user.type === 'Organization' ? [] : [{ n: fmt(user.following || 0), l: 'Követett' }]),
                ].map((st) => (
                  <View key={st.l} style={styles.statBox}>
                    <Text style={styles.statNum}>{st.n}</Text>
                    <Text style={styles.statLabel}>{tr(st.l)}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.sectionHead}>
                <Text style={styles.sectionTitle}>{tr('Repók')}</Text>
              </View>
              {repos.length === 0 && !loading && !error && <EmptyText>Nincs még publikus repó.</EmptyText>}
              {repos.map((r) => (
                <RepoCard key={r.id} repo={toRepo(r)} onPress={(rp) => setOpen(rp)} />
              ))}
              {more && (
                <Btn style={styles.secondaryBtn} onPress={loadMore}>
                  {loadingMore ? (
                    <ActivityIndicator size="small" color={C.muted} />
                  ) : (
                    <Text style={styles.secondaryBtnText}>{tr('Több betöltése')}</Text>
                  )}
                </Btn>
              )}
            </View>
          )}
        </ScrollView>
      </View>
      {!!open && (
        <RepoScreen
          repo={open}
          token={token}
          starredSet={starredSet}
          onToggleStar={onToggleStar}
          fromOwner={login}
          onClose={() => setOpen(null)}
        />
      )}
    </Modal>
  );
}

function RepoScreen({ repo, token, onClose, starredSet, onToggleStar, fromOwner }) {
  const { owner, name } = repo || {};
  useEffect(() => {
    trackRepoView(owner, name);
  }, [owner, name]);
  const gh = useGhLinks();
  const [info, setInfo] = useState(null);
  const [path, setPath] = useState('');
  const [entries, setEntries] = useState([]);
  const [readme, setReadme] = useState(null);
  const [releases, setReleases] = useState([]);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rawView, setRawView] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const draftHist = useTextHistory(draft, setDraft);
  const [commitMsg, setCommitMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState('');
  const [relView, setRelView] = useState(null);
  const [filesView, setFilesView] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [composer, setComposer] = useState(null);
  const [thread, setThread] = useState(null);
  const [listView, setListView] = useState(null);
  const [cnt, setCnt] = useState({ issue: null, pr: null });
  const [ownerOpen, setOwnerOpen] = useState(false);
  const [starLocal, setStarLocal] = useState(null);
  const [starBase, setStarBase] = useState(null);
  const { watchedSet: ctxWatched, onToggleWatch: ctxToggleWatch } = React.useContext(GhLinkContext);
  const [watchApi, setWatchApi] = useState(null);
  const [watchLocal, setWatchLocal] = useState(null);
  const [watchSwiping, setWatchSwiping] = useState(false);
  const initialStarred = useRef(!!(starredSet && starredSet.has(`${owner}/${name}`)));
  useEffect(() => {
    if (!token || !owner || !name) return undefined;
    let ok = true;
    ghGet(`/repos/${owner}/${name}/subscription`, token)
      .then((d) => {
        if (ok) setWatchApi(!!(d && d.subscribed && !d.ignored));
      })
      .catch((e) => {
        if (ok && e && e.status === 404) setWatchApi(false);
      });
    return () => {
      ok = false;
    };
  }, [token, owner, name]);
  const plusRef = useRef(null);
  const relPos = useRef({});
  const segY = useRef({});
  const seq = useRef(0);
  const rseq = useRef(0);
  const actions = useRef({});
  const scrollRef = useRef(null);
  const [editMode, setEditMode] = useState('write');
  const [editSel, setEditSel] = useState({ start: 0, end: 0 });
  const [editForceSel, setEditForceSel] = useState(null);
  const editRef = useRef(null);
  const editAlive = useRef(true);
  useEffect(() => {
    editAlive.current = true;
    return () => {
      editAlive.current = false;
    };
  }, []);
  const [kbPad, setKbPad] = useState(0);
  const wrapRef = useRef(null);
  const scrollYRef = useRef(0);
  const viewHRef = useRef(0);
  const editBlockY = useRef(0);
  const editInputY = useRef(0);
  const editWrapY = useRef(0);
  const editInputW = useRef(0);
  const kbTopRef = useRef(null);

  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const timers = [];
    const measure = () => {
      const w = wrapRef.current;
      const top = kbTopRef.current;
      if (!w || !w.measureInWindow) return;
      if (top == null) {
        setKbPad(0);
        return;
      }
      w.measureInWindow((x, y, wd, h) => {
        if (kbTopRef.current == null) return;
        setKbPad(Math.max(0, Math.round(y + h - kbTopRef.current)));
      });
    };
    const clear = () => {
      while (timers.length) clearTimeout(timers.pop());
    };
    const a = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      const c = e.endCoordinates || {};
      kbTopRef.current = c.screenY != null ? c.screenY : Dimensions.get('screen').height - (c.height || 0);
      clear();
      [0, 150, 400].forEach((ms) => timers.push(setTimeout(measure, ms)));
    });
    const b = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => {
      kbTopRef.current = null;
      clear();
      setKbPad(0);
    });
    return () => {
      clear();
      a.remove();
      b.remove();
    };
  }, []);

  const ensureCaretVisible = useCallback((text, caret) => {
    const sc = scrollRef.current;
    const vh = viewHRef.current;
    if (!sc || !vh) return;
    const charW = 12.5 * 0.6;
    const cpl = Math.max(10, Math.floor(((editInputW.current || 300) - 24) / charW));
    const before = String(text).slice(0, Math.max(0, caret)).split('\n');
    let lines = 0;
    for (let i = 0; i < before.length; i++) {
      lines += i === before.length - 1 ? Math.floor(before[i].length / cpl) + 1 : Math.max(1, Math.ceil(before[i].length / cpl));
    }
    const caretY = editBlockY.current + editWrapY.current + editInputY.current + 12 + (lines - 1) * 18;
    const y = scrollYRef.current;
    if (caretY + 18 + 28 > y + vh) sc.scrollTo({ y: Math.max(0, caretY + 18 + 28 - vh), animated: false });
    else if (caretY - 28 < y) sc.scrollTo({ y: Math.max(0, caretY - 28), animated: false });
  }, []);

  const loadDir = useCallback(
    async (p) => {
      const id = ++seq.current;
      setLoading(true);
      setError('');
      setFile(null);
      setEditing(false);
      setRelView(null);
      setFilesView(false);
      try {
        const list = await ghGet(`/repos/${owner}/${name}/contents/${encPath(p)}`, token);
        if (id !== seq.current) return;
        const arr = (Array.isArray(list) ? list : []).slice().sort((a, b) => {
          if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
          return a.name.localeCompare(b.name);
        });
        setEntries(arr);
        setPath(p);
        if (p === '') {
          const rid = ++rseq.current;
          ghGet(`/repos/${owner}/${name}/readme`, token)
            .then(async (meta) => {
              const t = String(await ghGet(`/repos/${owner}/${name}/contents/${encPath(meta.path)}`, token, true));
              if (rid === rseq.current)
                setReadme({ name: meta.name, path: meta.path, text: t.slice(0, FILE_MAX_CHARS), full: t.length <= FILE_MAX_CHARS });
            })
            .catch(() => rid === rseq.current && setReadme(null));
        }
      } catch (e) {
        if (id === seq.current) setError(errText(e));
      } finally {
        if (id === seq.current) setLoading(false);
      }
    },
    [owner, name, token]
  );

  useEffect(() => {
    if (!repo) return undefined;
    setInfo(null);
    setPath('');
    setEntries([]);
    setReadme(null);
    setReleases([]);
    setRelView(null);
    setFile(null);
    setEditing(false);
    loadDir('');
    let alive = true;
    ghGet(`/repos/${owner}/${name}`, token)
      .then((d) => alive && setInfo(d))
      .catch(() => {});
    ghGet(`/repos/${owner}/${name}/releases?per_page=20`, token)
      .then((d) => {
        if (!alive) return;
        const l = Array.isArray(d) ? d : [];
        setReleases(l);
        if (repo.relId && l.some((r) => r.id === repo.relId)) setRelView({ all: true, id: repo.relId });
        else if (repo.relTag && l.some((r) => r.tag_name === repo.relTag)) {
          const hit = l.find((r) => r.tag_name === repo.relTag);
          setRelView({ all: true, id: hit.id });
        } else if (repo.relLatest) {
          const lr = l.find((r) => !r.prerelease && !r.draft) || l[0];
          if (lr) setRelView({ all: true, id: lr.id });
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
      seq.current++;
      rseq.current++;
    };
  }, [repo, owner, name, token, loadDir]);

  useEffect(() => {
    if (!token || !owner || !name) return undefined;
    let ok = true;
    fetch(`${GH_API}/user/starred/${owner}/${name}`, {
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` },
    })
      .then((r) => {
        if (!ok) return;
        if (r.status === 204) setStarBase(true);
        else if (r.status === 404) setStarBase(false);
      })
      .catch(() => {});
    return () => {
      ok = false;
    };
  }, [token, owner, name]);

  const loadCounts = useCallback(() => {
    if (!owner || !name) return;
    ['issue', 'pr'].forEach((k) => {
      ghGet(`/search/issues?q=${encodeURIComponent(`repo:${owner}/${name} is:${k} is:open`)}&per_page=1`, token)
        .then((d) => setCnt((c) => ({ ...c, [k]: d && d.total_count != null ? d.total_count : null })))
        .catch(() => {});
    });
  }, [owner, name, token]);

  useEffect(() => {
    loadCounts();
  }, [loadCounts]);

  const openFile = async (entry) => {
    const id = ++seq.current;
    setEditing(false);
    setRelView(null);
    setSaveErr('');
    setRawView(false);
    const base = { name: entry.name, path: entry.path };
    setLoading(true);
    setError('');
    try {
      if (IMG_EXT.test(entry.name)) {
        const uri = await loadRepoImage(owner, name, entry.path, token);
        if (id === seq.current) setFile({ ...base, kind: 'image', uri });
        return;
      }
      if (entry.size > FILE_MAX_BYTES) {
        if (id === seq.current) setFile({ ...base, kind: 'other', msg: 'A fájl túl nagy az előnézethez.' });
        return;
      }
      const t = String(await ghGet(`/repos/${owner}/${name}/contents/${encPath(entry.path)}`, token, true));
      if (id !== seq.current) return;
      if (t.indexOf('\u0000') !== -1) {
        setFile({ ...base, kind: 'other', msg: 'Ez a fájl nem szöveges, nem jeleníthető meg.' });
      } else {
        setFile({
          ...base,
          kind: 'text',
          text: t.slice(0, FILE_MAX_CHARS),
          full: t.length <= FILE_MAX_CHARS,
          msg: t.length > FILE_MAX_CHARS ? 'A fájl eleje látszik.' : '',
        });
      }
    } catch (e) {
      if (id === seq.current) setError(errText(e));
    } finally {
      if (id === seq.current) setLoading(false);
    }
  };

  const openPath = async (p) => {
    if (!p) {
      loadDir('');
      return;
    }
    const id = ++seq.current;
    setLoading(true);
    setError('');
    try {
      const j = await ghGet(`/repos/${owner}/${name}/contents/${encPath(p)}`, token);
      if (id !== seq.current) return;
      if (Array.isArray(j)) loadDir(p);
      else openFile({ name: j.name, path: j.path, size: j.size });
    } catch (e) {
      if (id === seq.current) {
        setError(errText(e));
        setLoading(false);
      }
    }
  };

  const handleLink = (href, dir) => {
    const h = String(href || '').trim();
    if (!h || h.startsWith('#')) return;
    const im = h.match(new RegExp(`^https?://github\\.com/${escRe(owner)}/${escRe(name)}/(?:issues|pull)/(\\d+)`, 'i'));
    if (im) {
      setThread({ number: Number(im[1]) });
      return;
    }
    let rel = null;
    const m = h.match(new RegExp(`^https?://github\\.com/${escRe(owner)}/${escRe(name)}/(?:blob|tree)/[^/]+/(.+)$`, 'i'));
    if (m) rel = resolveRepoPath(m[1], '');
    else if (!/^[a-z][a-z0-9+.-]*:/i.test(h) && !h.startsWith('//')) rel = resolveRepoPath(h, dir);
    if (rel === null) {
      const pt = parseGhUrl(h.startsWith('//') ? `https:${h}` : h);
      if (pt && pt.type === 'repo' && pt.owner.toLowerCase() === String(owner).toLowerCase() && pt.name.toLowerCase() === String(name).toLowerCase()) return;
      gh.open(h).catch(() => {});
    } else actions.current.openPath(rel);
  };
  actions.current = { openPath };

  const demoWrite = !token && isDemoRepo(owner, name);
  const canPush = !!(info && info.permissions && info.permissions.push && (token || demoWrite));
  const showPlus = (!!token || demoWrite) && (relView ? canPush : true);

  const applyEditFormat = (k) => {
    draftHist.mark();
    const r = applyMdFormat(draft, editSel, k);
    setDraft(r.text);
    setEditSel({ start: r.start, end: r.end });
    setEditForceSel({ start: r.start, end: r.end });
    setTimeout(() => editAlive.current && setEditForceSel(null), 200);
    if (editRef.current && editRef.current.focus) editRef.current.focus();
  };

  const beginEdit = (f) => {
    draftHist.reset(f.text || '');
    setDraft(f.text || '');
    setEditSel({ start: 0, end: 0 });
    setCommitMsg(`Update ${f.name}`);
    setSaveErr('');
    setEditMode('write');
    setEditing(true);
  };

  const openReadme = (edit) => {
    if (!readme) return;
    const f = { name: readme.name, path: readme.path, kind: 'text', text: readme.text, full: readme.full, msg: '' };
    seq.current++;
    setFile(f);
    setRawView(false);
    if (edit) beginEdit(f);
    else setEditing(false);
  };

  const save = async () => {
    if (!file || saving) return;
    setSaving(true);
    setSaveErr('');
    try {
      const cur = await ghGet(`/repos/${owner}/${name}/contents/${encPath(file.path)}`, token);
      const body = {
        message: commitMsg.trim() || `Update ${file.name}`,
        content: toBase64(draft),
        sha: cur.sha,
      };
      if (info && info.default_branch) body.branch = info.default_branch;
      await ghSend('PUT', `/repos/${owner}/${name}/contents/${encPath(file.path)}`, token, body);
      setFile({ ...file, text: draft });
      if (readme && readme.path === file.path) setReadme({ ...readme, text: draft.slice(0, FILE_MAX_CHARS) });
      setEditing(false);
    } catch (e) {
      setSaveErr(
        e && (e.status === 409 || e.status === 422)
          ? 'A fájl közben megváltozott a GitHubon. Lépj ki, nyisd meg újra, és szerkeszd újra.'
          : e && (e.status === 403 || e.status === 404)
          ? 'Nincs írási jogod ehhez a repóhoz (vagy a belépési token nem engedi a módosítást).'
          : 'Nem sikerült menteni. Ellenőrizd az internetkapcsolatot.'
      );
    } finally {
      setSaving(false);
    }
  };

  const openFilesView = () => {
    setFilesView(true);
    if (scrollRef.current) scrollRef.current.scrollTo({ y: 0, animated: false });
  };

  const openMenu = () => {
    const show = (a) => {
      setMenuAnchor(a);
      setMenuOpen(true);
    };
    if (plusRef.current && plusRef.current.measureInWindow) {
      plusRef.current.measureInWindow((x, y, w, h) => show({ x, y, w, h }));
    } else show(null);
  };

  const pickKind = (k) => {
    setMenuOpen(false);
    if (k === 'issue' || k === 'pr') setComposer({ kind: k });
    else setComposer({ kind: k, dir: file ? parentDir(file.path) : path });
  };

  const refreshRepo = async () => {
    if (editing) return;
    const tasks = [];
    if (file) tasks.push(openFile({ name: file.name, path: file.path }));
    else if (!relView && !filesView) tasks.push(loadDir(path));
    tasks.push(
      ghGet(`/repos/${owner}/${name}`, token)
        .then((d) => setInfo(d))
        .catch(() => {})
    );
    tasks.push(
      ghGet(`/repos/${owner}/${name}/releases?per_page=20`, token)
        .then((d) => setReleases(Array.isArray(d) ? d : []))
        .catch(() => {})
    );
    loadCounts();
    await Promise.all(tasks);
  };

  const afterCommit = () => {
    const d = composer ? composer.dir : path;
    setComposer(null);
    loadDir(d);
  };

  const afterRelease = (rel) => {
    setComposer(null);
    ghGet(`/repos/${owner}/${name}/releases?per_page=20`, token)
      .then((d) => {
        const l = Array.isArray(d) ? d : [];
        setReleases(l);
        if (rel && l.some((r) => r.id === rel.id)) {
          setFile(null);
          setEditing(false);
          setRelView({ all: true, id: rel.id });
        }
      })
      .catch(() => {});
  };

  const openRelFromBox = (id) => {
    setRelView({ all: true, id });
    setTimeout(() => {
      if (scrollRef.current) scrollRef.current.scrollTo({ y: Math.max(0, (segY.current[id] || 0) + (relPos.current[id] || 0) + 8), animated: false });
    }, 80);
  };

  const goBack = () => {
    if (relView) {
      setRelView(null);
      return;
    }
    if (editing) {
      if (file && draft !== file.text) {
        appAlert(tr('Elveted a módosításokat?'), tr('A nem mentett változtatások elvesznek.'), [
          { text: tr('Mégse'), style: 'cancel' },
          { text: tr('Elvetés'), style: 'destructive', onPress: () => setEditing(false) },
        ]);
      } else setEditing(false);
      return;
    }
    if (file) {
      setFile(null);
      return;
    }
    if (filesView) {
      setFilesView(false);
      return;
    }
    if (path) {
      loadDir(path.split('/').slice(0, -1).join('/'));
      return;
    }
    onClose();
  };

  const mdPath = file ? file.path : readme ? readme.path : '';
  const dir = mdPath.includes('/') ? mdPath.split('/').slice(0, -1).join('/') : '';
  const ctx = useMemo(
    () => ({ owner, name, token, dir, onLink: (h) => handleLink(h, dir) }),
    [owner, name, token, dir]
  );

  if (!repo) return null;
  const url = (info && info.html_url) || repo.url || `https://github.com/${owner}/${name}`;
  const desc = (info && info.description) || repo.desc;
  const lang = (info && info.language) || repo.lang;
  const stars = info ? info.stargazers_count : repo.stars;
  const forks = info ? info.forks_count : repo.forks;
  const isPrivate = info ? info.private : repo.isPrivate;
  const avUrl = info && info.owner && info.owner.avatar_url;
  const avatar = avUrl && !isDemoImg(avUrl) ? avUrl : '';
  const title = relView
    ? tr('Kiadások')
    : editing
    ? tr('Szerkesztés')
    : file ? file.name : filesView ? tr('Fájlok') : path ? path.split('/').pop() : name;
  const isMd = !!file && MD_EXT.test(file.name);
  const latestRel = releases.find((r) => !r.prerelease && !r.draft) || null;
  const canEditFile = !!file && file.kind === 'text' && !!file.full && canPush && !editing;

  const baseStar = starBase === null ? initialStarred.current : starBase;
  const starred = starLocal === null ? baseStar : starLocal;
  const starDelta = starred === baseStar ? 0 : starred ? 1 : -1;
  const isRoot = !relView && !file && !filesView && !path;
  const fullName = `${owner}/${name}`;

  const toggleStarHere = () => {
    const want = !starred;
    setStarLocal(want);
    const item = {
      id: (info && info.id) || repo.id || fullName,
      owner,
      name,
      desc: desc || '',
      lang: lang || '–',
      stars: stars || 0,
      forks: forks || 0,
      url,
    };
    if (onToggleStar && !!(starredSet && starredSet.has(fullName)) !== want) onToggleStar(item);
    else if (token) {
      (want ? starRepo : unstarRepo)(token, owner, name).catch(() => setStarLocal(!want));
    }
  };

  const watching = watchLocal !== null ? watchLocal : watchApi !== null ? watchApi : !!(ctxWatched && ctxWatched.has(fullName));
  const toggleWatchHere = () => {
    const want = !watching;
    setWatchLocal(want);
    const item = {
      id: (info && info.id) || repo.id || fullName,
      owner,
      name,
      desc: desc || '',
      lang: lang || '–',
      stars: stars || 0,
      forks: forks || 0,
      url,
    };
    if (ctxToggleWatch && !!(ctxWatched && ctxWatched.has(fullName)) !== want) ctxToggleWatch(item);
    else if (token) {
      (want ? watchRepo(token, owner, name) : unwatchRepo(token, owner, name)).catch((e) => {
        setWatchLocal(!want);
        appAlert(
          tr('Figyelés'),
          `${tr('Nem sikerült módosítani a figyelést.')} (${e && e.status ? e.status : e && e.message ? e.message : '?'})\n${tr('Ehhez a GitHub-bejelentkezésnek kell a „notifications” vagy a „repo” jogosultság.')}`
        );
      });
    }
  };

  const openOwner = () => {
    if (fromOwner && String(fromOwner).toLowerCase() === String(owner).toLowerCase()) onClose();
    else setOwnerOpen(true);
  };

  return (
    <Modal animationType="slide" onRequestClose={goBack} statusBarTranslucent>
      <View style={styles.repoWrap}>
        <View style={styles.repoHead}>
          <Btn style={styles.roundBtn} onPress={goBack}>
            <Ionicons name="arrow-back" size={20} color={ic('arrow-back')} />
          </Btn>
          <View style={{ flex: 1 }}>
            <Text style={styles.repoOver} numberOfLines={1} onPress={isRoot ? openOwner : undefined}>
              {relView ? `${owner}/${name}` : file ? `${owner}/${name}/${file.path}` : filesView ? `${owner}/${name}` : path ? `${owner}/${name}/${path}` : owner}
            </Text>
            <Text style={styles.repoTitle} numberOfLines={1}>{title}</Text>
          </View>
          {editing ? (
            <>
              <HistoryBtns h={draftHist} />
              <Btn style={[styles.roundBtn, saving && { opacity: 0.5 }]} onPress={save}>
                {saving ? (
                  <ActivityIndicator size="small" color={C.muted} />
                ) : (
                  <Ionicons name="checkmark" size={21} color={ic('checkmark')} />
                )}
              </Btn>
            </>
          ) : (
            <>
              {canEditFile && (
                <Btn style={styles.roundBtn} onPress={() => beginEdit(file)}>
                  <Ionicons name="create-outline" size={19} color={ic('create-outline')} />
                </Btn>
              )}
              {showPlus && (
                <View ref={plusRef} collapsable={false}>
                  <Btn style={styles.roundBtn} onPress={relView ? () => setComposer({ kind: 'release', dir: '' }) : openMenu}>
                    <Ionicons name="add" size={22} color={ic('add')} />
                  </Btn>
                </View>
              )}
              <Btn style={styles.roundBtn} onPress={() => openExternal(relView ? `${url}/releases` : url)}>
                <Ionicons name="open-outline" size={19} color={ic('open-outline')} />
              </Btn>
            </>
          )}
        </View>

        <View
          ref={wrapRef}
          collapsable={false}
          style={{ flex: 1, paddingBottom: kbPad }}
          onLayout={(e) => {
            viewHRef.current = e.nativeEvent.layout.height;
          }}
        >
          <PullScroll
            ref={scrollRef}
            scrollEnabled={!watchSwiping}
            contentContainerStyle={styles.repoBody}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            onScroll={(e) => {
              scrollYRef.current = e.nativeEvent.contentOffset.y;
            }}
            scrollEventThrottle={16}
            onRefresh={refreshRepo}
            pullDisabled={editing}
            chipInset={16}
          >
            {!file && !path && !relView && !filesView && (
              <WatchSwipe item={repo} watched={watching} onToggleWatch={toggleWatchHere} onSwipeLock={setWatchSwiping} capBottom={16}>
                <View style={styles.repoInfo}>
                  <View style={styles.rowCenter}>
                    <Btn style={[styles.rowCenter, { flexShrink: 1, marginRight: 12 }]} onPress={openOwner}>
                      {avatar ? (
                        <Image source={{ uri: avatar }} style={styles.repoAvatar} />
                      ) : (
                        <View style={[styles.ownerAvatar, { width: 22, height: 22, borderRadius: 11 }]}>
                          <Text style={styles.ownerAvatarText}>{String(owner || '?')[0].toUpperCase()}</Text>
                        </View>
                      )}
                      <Text style={styles.repoOwnerLink} numberOfLines={1}>{owner}</Text>
                    </Btn>
                    <Ionicons
                      name={isPrivate ? 'lock-closed-outline' : 'book-outline'}
                      size={16}
                      color={ic(isPrivate ? 'lock-closed-outline' : 'book-outline')}
                    />
                    {!!isPrivate && <Text style={styles.repoVis}>{tr('Privát')}</Text>}
                    <View style={{ flex: 1 }} />
                    <StarButton starred={!!starred} onPress={toggleStarHere} style={styles.repoStarBtn} />
                  </View>
                  {!!desc && <AText style={styles.repoDesc}>{desc}</AText>}
                  <View style={styles.repoStats}>
                    {!!lang && (
                      <View style={styles.repoStat}>
                        <Ionicons name="code-slash-outline" size={14} color={ic('code-slash-outline')} />
                        <Text style={styles.repoStatText}>{lang}</Text>
                      </View>
                    )}
                    {stars != null && (
                      <View style={styles.repoStat}>
                        <Ionicons name="star" size={14} color={ic('star')} />
                        <Text style={styles.repoStatText}>{fmt(stars + starDelta)}</Text>
                      </View>
                    )}
                    {forks != null && (
                      <View style={styles.repoStat}>
                        <Ionicons name="git-network-outline" size={14} color={ic('git-network-outline')} />
                        <Text style={styles.repoStatText}>{fmt(forks)}</Text>
                      </View>
                    )}
                    {!!(info && info.default_branch) && (
                      <View style={styles.repoStat}>
                        <Ionicons name="git-branch-outline" size={14} color={ic('git-branch-outline')} />
                        <Text style={styles.repoStatText}>{info.default_branch}</Text>
                      </View>
                    )}
                  </View>
                </View>
              </WatchSwipe>
            )}

            {loading && <ActivityIndicator color={C.muted} style={{ marginVertical: 24 }} />}
            {!!error && (
              <View style={{ alignItems: 'center', paddingVertical: 20 }}>
                <Text style={styles.errorBanner}>{tr(error)}</Text>
                <Btn style={styles.primaryBtn} onPress={() => openExternal(url)}>
                  <Text style={styles.primaryBtnText}>{tr('Megnyitás GitHubon')}</Text>
                </Btn>
              </View>
            )}

            {!!relView && !error && (
              <View>
                {releases.length === 0 && (
                  <View style={styles.relBox}>
                    <Text style={styles.repoNote}>{tr('Még nincs kiadás.')}</Text>
                  </View>
                )}
                {(() => {
                  const segs = [];
                  releases.forEach((r) => {
                    const open = relView.id === r.id;
                    const last = segs[segs.length - 1];
                    if (!open && last && !last.open) last.items.push(r);
                    else segs.push({ open, items: [r] });
                  });
                  return segs.map((sg) => (
                    <View
                      key={sg.items[0].id}
                      style={styles.relBox}
                      onLayout={(e) => {
                        sg.items.forEach((r) => {
                          segY.current[r.id] = e.nativeEvent.layout.y;
                        });
                      }}
                    >
                      {sg.items.map((r, k) => (
                        <View
                          key={r.id}
                          onLayout={(e) => {
                            relPos.current[r.id] = e.nativeEvent.layout.y;
                          }}
                        >
                          <ReleaseRow
                            r={r}
                            latest={!!latestRel && latestRel.id === r.id}
                            first={k === 0}
                            open={sg.open}
                            onPress={() => setRelView({ all: true, id: sg.open ? null : r.id })}
                          />
                          {sg.open && (
                            <View style={styles.relOpenBody}>
                              <ReleaseDetail
                                hideHead
                                r={r}
                                latest={!!latestRel && latestRel.id === r.id}
                                repoUrl={url}
                                ctx={ctx}
                                onEdit={
                                  canPush
                                    ? () => setComposer({ kind: 'release', rel: r, isLatest: !!latestRel && latestRel.id === r.id })
                                    : undefined
                                }
                              />
                            </View>
                          )}
                        </View>
                      ))}
                    </View>
                  ));
                })()}
              </View>
            )}

            {!!file && editing && (
              <View onLayout={(e) => { editBlockY.current = e.nativeEvent.layout.y; }}>
                <Text style={styles.editLabel}>{tr('Commit üzenet')}</Text>
                <TextInput
                  style={styles.commitInput}
                  value={commitMsg}
                  onChangeText={setCommitMsg}
                  placeholder={`Update ${file.name}`}
                  placeholderTextColor={C.dim}
                />
                <Text style={styles.editLabel}>{tr('Tartalom')}</Text>
                {isMd && (
                  <View style={[styles.segRow, { marginTop: 0 }]}>
                    <Btn style={[styles.seg, editMode === 'write' && styles.segOn]} onPress={() => setEditMode('write')}>
                      <Text style={styles.segText}>{tr('Írás')}</Text>
                    </Btn>
                    <Btn
                      style={[styles.seg, editMode === 'preview' && styles.segOn]}
                      onPress={() => {
                        Keyboard.dismiss();
                        setEditMode('preview');
                      }}
                    >
                      <Text style={styles.segText}>{tr('Előnézet')}</Text>
                    </Btn>
                  </View>
                )}
                {isMd && editMode === 'preview' ? (
                  <View style={[styles.ghBox, { minHeight: 200 }]}>
                    {draft.trim() ? (
                      <GhReadme
                        owner={owner}
                        name={name}
                        path={file.path}
                        token={token}
                        isPrivate={!!isPrivate}
                        branch={info && info.default_branch}
                        text={draft}
                        ctx={ctx}
                        scrollRef={scrollRef}
                      />
                    ) : (
                      <Text style={styles.repoNote}>{tr('Nincs mit előnézni.')}</Text>
                    )}
                  </View>
                ) : (
                  <View onLayout={(e) => { editWrapY.current = e.nativeEvent.layout.y; }}>
                    {isMd && <MdToolbar onFmt={applyEditFormat} />}
                    <TextInput
                      ref={editRef}
                      style={[styles.editInput, isMd && { marginTop: 6 }]}
                      value={draft}
                      onChangeText={setDraft}
                      selection={editForceSel || undefined}
                      onLayout={(e) => {
                        editInputY.current = e.nativeEvent.layout.y;
                        editInputW.current = e.nativeEvent.layout.width;
                      }}
                      onSelectionChange={(e) => {
                        setEditSel(e.nativeEvent.selection);
                        ensureCaretVisible(draft, e.nativeEvent.selection.end);
                      }}
                      multiline
                      scrollEnabled={false}
                      autoCapitalize="none"
                      autoCorrect={false}
                      spellCheck={false}
                      textAlignVertical="top"
                    />
                  </View>
                )}
                {!!saveErr && <Text style={styles.errorBanner}>{tr(saveErr)}</Text>}
                <Btn style={[styles.primaryBtn, saving && { opacity: 0.6 }]} onPress={save}>
                  <Text style={styles.primaryBtnText}>{tr(saving ? 'Mentés…' : 'Mentés a GitHubra')}</Text>
                </Btn>
              </View>
            )}

            {!!file && !editing && !loading && !error && (
              <View>
                {!!file.msg && <Text style={styles.repoNote}>{tr(file.msg)}</Text>}
                {file.kind === 'image' && <FileImage uri={file.uri} />}
                {file.kind === 'text' && (
                  <View>
                    {isMd && (
                      <View style={styles.segRow}>
                        <Btn style={[styles.seg, !rawView && styles.segOn]} onPress={() => setRawView(false)}>
                          <Text style={styles.segText}>{tr('Előnézet')}</Text>
                        </Btn>
                        <Btn style={[styles.seg, rawView && styles.segOn]} onPress={() => setRawView(true)}>
                          <Text style={styles.segText}>{tr('Forrás')}</Text>
                        </Btn>
                      </View>
                    )}
                    {isMd && !rawView ? (
                      <View style={styles.ghBox}>
                        <GhReadme
                          owner={owner}
                          name={name}
                          path={file.path}
                          token={token}
                          isPrivate={!!isPrivate}
                          branch={info && info.default_branch}
                          text={file.text}
                          ctx={ctx}
                          scrollRef={scrollRef}
                        />
                      </View>
                    ) : isMd ? (
                      <View style={styles.fileBox}>
                        <Text style={styles.fileText} selectable>{file.text}</Text>
                      </View>
                    ) : (
                      !!file.text && (
                        <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false} style={styles.fileBox}>
                          <Text style={styles.fileText} selectable>{file.text}</Text>
                        </ScrollView>
                      )
                    )}
                    {canPush && !file.full && (
                      <Text style={styles.repoNote}>{tr('Ez a fájl túl hosszú az appban való szerkesztéshez.')}</Text>
                    )}
                  </View>
                )}
              </View>
            )}

            {!file && !relView && !error && (
              <View>
                {!path && !filesView && (releases.length > 0 || canPush) && (
                  <ReleasesBox
                    releases={releases}
                    latest={latestRel}
                    onAll={() => setRelView({ all: true })}
                    onOpen={openRelFromBox}
                  />
                )}
                {!path && !filesView && (
                  <View>
                    <View style={styles.relPair}>
                      {(!info || info.has_issues !== false) && (
                        <Btn style={[styles.relBox, styles.relHead, styles.relHalf]} onPress={() => setListView('issue')}>
                          <Ionicons name="alert-circle-outline" size={17} color={ic('alert-circle-outline')} />
                          <Text style={styles.relTitle} numberOfLines={1}>Issues</Text>
                          {cnt.issue != null && (
                            <View style={styles.relCount}>
                              <Text style={styles.relCountText}>{cnt.issue}</Text>
                            </View>
                          )}
                        </Btn>
                      )}
                      <Btn style={[styles.relBox, styles.relHead, styles.relHalf]} onPress={() => setListView('pr')}>
                        <Ionicons name="git-pull-request-outline" size={17} color={ic('git-pull-request-outline')} />
                        <Text style={styles.relTitle} numberOfLines={1}>Pull requests</Text>
                        {cnt.pr != null && (
                          <View style={styles.relCount}>
                            <Text style={styles.relCountText}>{cnt.pr}</Text>
                          </View>
                        )}
                      </Btn>
                    </View>
                  </View>
                )}
                {entries.length > 0 &&
                  (() => {
                    const limited = !path && !filesView;
                    const shown = limited ? entries.slice(0, FILES_PREVIEW) : entries;
                    return (
                      <>
                        {limited && (
                          <Btn style={[styles.relBox, styles.relHead, styles.filesHead]} onPress={openFilesView}>
                            <Text style={styles.relTitle}>{tr('Fájlok')}</Text>
                            <View style={styles.relCount}>
                              <Text style={styles.relCountText}>{entries.length}</Text>
                            </View>
                            <View style={{ flex: 1 }} />
                            <Ionicons name="chevron-forward" size={16} color={C.muted} />
                          </Btn>
                        )}
                        <View style={styles.fileList}>
                          {shown.map((en, i) => {
                            const dirE = en.type === 'dir';
                            const icon = dirE ? 'folder-outline' : IMG_EXT.test(en.name) ? 'image-outline' : 'document-text-outline';
                            return (
                              <Btn
                                key={en.path}
                                style={[styles.fileRow, i === shown.length - 1 && { borderBottomWidth: 0 }]}
                                onPress={() => (dirE ? loadDir(en.path) : openFile(en))}
                              >
                                <Ionicons name={icon} size={19} color={ic(icon)} />
                                <Text style={styles.fileName} numberOfLines={1}>{en.name}</Text>
                                {dirE && <Ionicons name="chevron-forward" size={16} color={C.muted} />}
                              </Btn>
                            );
                          })}
                        </View>
                      </>
                    );
                  })()}
                {!loading && entries.length === 0 && <Text style={styles.repoNote}>{tr('Ez a mappa üres.')}</Text>}
                {!!readme && !path && !filesView && (
                  <View style={styles.ghBox}>
                    <Btn style={styles.ghHead} onPress={() => openReadme(false)}>
                      <Ionicons name="book-outline" size={16} color={ic('book-outline')} />
                      <Text style={styles.ghHeadText} numberOfLines={1}>{readme.name}</Text>
                      {canPush && readme.full && (
                        <Btn style={styles.miniBtn} onPress={() => openReadme(true)}>
                          <Ionicons name="create-outline" size={16} color={ic('create-outline')} />
                        </Btn>
                      )}
                      <Ionicons name="expand-outline" size={16} color={C.muted} />
                    </Btn>
                    <GhReadme
                      owner={owner}
                      name={name}
                      path={readme.path}
                      token={token}
                      isPrivate={!!isPrivate}
                      branch={info && info.default_branch}
                      text={readme.text}
                      ctx={ctx}
                      scrollRef={scrollRef}
                    />
                  </View>
                )}
              </View>
            )}
          </PullScroll>
        </View>
        {menuOpen && <AddMenu anchor={menuAnchor} onClose={() => setMenuOpen(false)} onPick={pickKind} canPush={canPush} />}
        {ownerOpen && (
          <OwnerScreen
            login={owner}
            token={token}
            starredSet={starredSet}
            onToggleStar={onToggleStar}
            onClose={() => setOwnerOpen(false)}
          />
        )}
        {!!composer && (composer.kind === 'issue' || composer.kind === 'pr') && (
          <ThreadComposer
            kind={composer.kind}
            owner={owner}
            name={name}
            token={token}
            info={info}
            canPush={canPush}
            ctx={ctx}
            onClose={() => setComposer(null)}
            onDone={(res) => {
              setComposer(null);
              loadCounts();
              if (res && res.number) setThread({ number: res.number });
            }}
          />
        )}
        {gh.layer}
        {!!thread && (
          <ThreadScreen
            target={{ owner, name, number: thread.number }}
            token={token}
            onClose={() => setThread(null)}
            onChanged={loadCounts}
          />
        )}
        {!!listView && (
          <ThreadList
            owner={owner}
            name={name}
            token={token}
            kind={listView}
            onClose={() => {
              setListView(null);
              loadCounts();
            }}
            onNew={() => {
              const k = listView;
              setListView(null);
              setTimeout(() => setComposer({ kind: k }), 350);
            }}
          />
        )}
        {!!composer && composer.kind !== 'issue' && composer.kind !== 'pr' && (
          <RepoComposer
            kind={composer.kind}
            rel={composer.rel}
            isLatest={composer.isLatest}
            ctx={ctx}
            owner={owner}
            name={name}
            token={token}
            branch={(info && info.default_branch) || ''}
            dir={composer.dir}
            onClose={() => setComposer(null)}
            onDone={afterCommit}
            onReleased={afterRelease}
          />
        )}
      </View>
    </Modal>
  );
}

function SetShell({ visible = true, title, onClose, right, children, grow, onRefresh }) {
  const drag = useSheetDrag(onClose, visible);
  const custom = Platform.OS !== 'ios';
  const content = (
      <KeyboardAvoidingView
        style={styles.setScreen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {custom && (
          <View pointerEvents="box-none" style={[styles.grabberWrap, { top: (StatusBar.currentHeight || 24) - 9 }]}>
            <View {...drag.grab.panHandlers} style={{ width: 140, height: 36, alignItems: 'center', justifyContent: 'center' }}>
              <View style={styles.grabber} />
            </View>
          </View>
        )}
        <View
          style={[styles.setTop, Platform.OS === 'android' && { paddingTop: (StatusBar.currentHeight || 24) + 8 }]}
          {...(custom ? drag.pan.panHandlers : {})}
        >
          <View style={[styles.setTopBtn, { minWidth: 92 }]}>
            <Btn style={styles.roundBtn} onPress={onClose}>
              <Ionicons name="arrow-back" size={20} color={ic('arrow-back')} />
            </Btn>
          </View>
          <Text style={styles.setTopTitle} numberOfLines={1}>{title}</Text>
          {right || <View style={[styles.setTopBtn, { minWidth: 92 }]} />}
        </View>

        <PullScroll
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          automaticallyAdjustKeyboardInsets
          onRefresh={onRefresh}
          chipInset={16}
          contentContainerStyle={grow ? { flexGrow: 1, paddingBottom: 48 } : { paddingBottom: 60 }}
        >
          {children}
        </PullScroll>
      </KeyboardAvoidingView>
  );
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : undefined}
      transparent={custom}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {custom ? <Animated.View style={{ flex: 1, transform: [{ translateY: drag.y }] }}>{content}</Animated.View> : content}
    </Modal>
  );
}

function DetailSheet({ selected, onClose }) {
  if (!selected) return null;
  return (
    <SetShell title={T2('Részletek', 'Details')} onClose={onClose}>
      <View style={styles.setGroupWrap}>
        <View style={[styles.setGroup, { padding: 16 }]}>
          <View style={styles.rowCenter}>
            <View style={styles.cardIcon}>
              <Ionicons name={selected.icon} size={18} color={ic(selected.icon)} />
            </View>
            <Text style={styles.sheetOverline} numberOfLines={1}>{selected.overline}</Text>
          </View>
          {selected.tTitle ? (
            <AText style={styles.sheetTitle}>{selected.title}</AText>
          ) : (
            <Text style={styles.sheetTitle}>{selected.title}</Text>
          )}
          {!!selected.body && <AText style={styles.sheetBody}>{selected.body}</AText>}
          <Text style={styles.sheetMeta}>{selected.meta}</Text>
        </View>
      </View>

      <SetGroup>
        <Btn style={styles.setRow} activeOpacity={0.6} onPress={() => selected.url && openExternal(selected.url)}>
          <Text style={[styles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{tr('Megnyitás')}</Text>
          <Ionicons name="open-outline" size={18} color={C.muted} />
        </Btn>
      </SetGroup>
    </SetShell>
  );
}

function SetGroup({ title, footer, children }) {
  const kids = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={styles.setGroupWrap}>
      {!!title && <Text style={styles.setGroupTitle}>{title}</Text>}
      <View style={styles.setGroup}>
        {kids.map((k, i) => (
          <View key={i}>
            {i > 0 && <View style={styles.setSep} />}
            {k}
          </View>
        ))}
      </View>
      {!!footer && <Text style={styles.setFooter}>{footer}</Text>}
    </View>
  );
}

function SetField({ label, value, onChangeText, placeholder, multiline, keyboardType, autoCapitalize, editable }) {
  return (
    <View style={[styles.setRow, multiline && { alignItems: 'flex-start' }]}>
      <Text style={[styles.setLabel, multiline && { paddingTop: 2 }]}>{label}</Text>
      <TextInput
        style={[styles.setInput, multiline && { minHeight: 64, textAlignVertical: 'top' }]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={C.dim}
        multiline={multiline}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize || 'sentences'}
        autoCorrect={false}
        editable={editable !== false}
        selectionColor={C.soft}
      />
    </View>
  );
}

function SettingsScreen({ visible, onClose, user }) {
  useLang();
  const depth = React.useContext(DepthContext);
  const fluid = React.useContext(FluidContext);
  const links = React.useContext(LinksPrefContext);
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : undefined}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.setScreen}>
        <View style={[styles.setTop, Platform.OS === 'android' && { paddingTop: (StatusBar.currentHeight || 24) + 8 }]}>
          <View style={styles.setTopBtn}>
            <Btn style={styles.roundBtn} onPress={onClose}>
              <Ionicons name="arrow-back" size={20} color={ic('arrow-back')} />
            </Btn>
          </View>
          <Text style={styles.setTopTitle}>{T2('Beállítások', 'Settings')}</Text>
          <View style={styles.setTopBtn} />
        </View>

        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: 48 }}>
          {!!user && (
            <View style={styles.setAccount}>
              {user.avatar ? (
                <Image source={{ uri: user.avatar }} style={styles.setAvatar} />
              ) : (
                <View style={[styles.setAvatar, { alignItems: 'center', justifyContent: 'center' }]}>
                  <Text style={styles.setAvatarText}>{((user.name || user.login || '?')[0] || '?').toUpperCase()}</Text>
                </View>
              )}
              <Text style={styles.setAccName} numberOfLines={1}>{user.name || user.login}</Text>
              {!!user.login && <Text style={styles.setAccLogin} numberOfLines={1}>@{user.login}</Text>}
            </View>
          )}

          <View style={{ flex: 1 }} />

          <SetGroup
            footer={T2(
              'Bekapcsolva a telefonon megnyomott github.com linkek az OctoGitben nyílnak meg. Kikapcsolva a böngészőben.',
              'When on, github.com links you tap on your phone open in OctoGit. When off, they open in your browser.'
            )}
          >
            <View style={styles.setRow}>
              <Text style={[styles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{T2('GitHub-linkek az appban', 'Open GitHub links in the app')}</Text>
              <FluidSwitch value={links.on} onValueChange={links.set} trackColor={{ false: C.grayHi, true: '#4ade80' }} thumbColor={C.text} />
            </View>
          </SetGroup>

          <SetGroup
            footer={T2(
              'Kikapcsolva a gombokon nincs árnyék és üvegfény, laposabb lesz a felület.',
              'When off, buttons have no shadow or glass sheen, for a flatter look.'
            )}
          >
            <View style={styles.setRow}>
              <Text style={[styles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{T2('Mélységhatás', 'Depth effect')}</Text>
              <FluidSwitch value={depth.on} onValueChange={depth.set} trackColor={{ false: C.grayHi, true: '#4ade80' }} thumbColor={C.text} />
            </View>
          </SetGroup>

          <SetGroup
            footer={T2(
              'Kikapcsolva a kapcsolók, az alsó sáv és a kijelölők nem rugóznak és nem nyúlnak, csak simán váltanak. Gyengébb telefonon gyorsabb az app.',
              'When off, switches, the bottom bar and selectors do not bounce or stretch, they simply switch. The app runs faster on older phones.'
            )}
          >
            <View style={styles.setRow}>
              <Text style={[styles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{T2('Vizes mozgás', 'Fluid motion')}</Text>
              <FluidSwitch value={fluid.on} onValueChange={fluid.set} trackColor={{ false: C.grayHi, true: '#4ade80' }} thumbColor={C.text} />
            </View>
          </SetGroup>

          <SetGroup>
            {SETTINGS_LINKS.map((l) => (
              <Btn key={l.id} style={styles.setRow} activeOpacity={0.6} onPress={() => openExternal(l.url)}>
                <Text style={[styles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{tr(l.title)}</Text>
                <Ionicons name="open-outline" size={18} color={C.muted} />
              </Btn>
            ))}
          </SetGroup>
        </ScrollView>
      </View>
    </Modal>
  );
}

function ListSheet({ data, onClose }) {
  const gh = useGhLinks();
  if (!data) return null;
  return (
    <SetShell title={tr(data.title)} onClose={onClose} grow={!data.loading && data.items.length > 0}>
      {gh.layer}
      {data.loading ? (
        <ActivityIndicator color={C.muted} style={{ marginVertical: 28 }} />
      ) : data.items.length === 0 ? (
        <EmptyText>{tr(data.empty || 'Nincs itt semmi.')}</EmptyText>
      ) : (
        <>
        <View style={{ flex: 1 }} />
        <SetGroup>
          {data.items.map((it) => (
            <Btn
              key={it.id}
              style={styles.setRow}
              activeOpacity={0.6}
              onPress={() => {
                if (it.onPress) it.onPress();
                else if (it.url) gh.open(it.url).catch(() => {});
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.listRowTitle} numberOfLines={1}>{tr(it.title)}</Text>
                {!!it.sub && <Text style={styles.listRowSub} numberOfLines={1}>{tr(it.sub)}</Text>}
              </View>
              <Ionicons
                name={it.selected ? 'checkmark' : 'chevron-forward'}
                size={18}
                color={it.selected ? '#4ade80' : C.muted}
              />
            </Btn>
          ))}
        </SetGroup>
        </>
      )}
    </SetShell>
  );
}

let ExpoConstants = null;
try {
  ExpoConstants = require('expo-constants');
} catch (e) {
  ExpoConstants = null;
}
let ExpoUpdates = null;
try {
  ExpoUpdates = require('expo-updates');
} catch (e) {
  ExpoUpdates = null;
}
const OTA_ENABLED = !!(ExpoUpdates && ExpoUpdates.isEnabled);
const appVersion = () => {
  try {
    const c = ExpoConstants && (ExpoConstants.default || ExpoConstants);
    const cfg = c && (c.expoConfig || c.manifest);
    return (cfg && cfg.version) || '';
  } catch (e) {
    return '';
  }
};

const OCTOGIT_REPO = {
  id: 'akosdevhu/OctoGit',
  owner: 'akosdevhu',
  name: 'OctoGit',
  desc: '',
  lang: '–',
  stars: 0,
  forks: 0,
  topics: [],
  url: 'https://github.com/akosdevhu/OctoGit',
  avatar: 'https://github.com/akosdevhu.png?size=80',
};

const GH_RESERVED = new Set([
  'settings', 'notifications', 'login', 'logout', 'signup', 'join', 'explore', 'topics', 'trending', 'collections',
  'marketplace', 'sponsors', 'features', 'pricing', 'about', 'orgs', 'organizations', 'search', 'pulls', 'issues',
  'new', 'codespaces', 'apps', 'enterprise', 'events', 'security', 'readme', 'site', 'contact', 'customer-stories',
]);

function parseGhUrl(u) {
  const m = String(u || '')
    .trim()
    .match(/^(?:https?:)?\/\/(?:www\.)?github\.com\/([^/?#]+)(?:\/([^/?#]+))?(?:\/([^?#]*))?/i);
  if (!m) return null;
  const owner = m[1];
  if (GH_RESERVED.has(owner.toLowerCase())) return null;
  if (!m[2]) return { type: 'user', login: owner };
  const name = m[2].replace(/\.git$/i, '');
  const rest = m[3] || '';
  if (/^(?:archive|raw|releases\/download)\//i.test(rest)) return null;
  const im = rest.match(/^(?:issues|pull)\/(\d+)/i);
  if (im) return { type: 'thread', owner, name, number: Number(im[1]) };
  return { type: 'repo', owner, name };
}

const GhLinkContext = React.createContext({ token: null, starredSet: new Set(), onToggleStar: () => {}, watchedSet: new Set(), onToggleWatch: null });

function useGhLinks() {
  const { token, starredSet, onToggleStar } = React.useContext(GhLinkContext);
  const [target, setTarget] = useState(null);
  const open = useCallback((href) => {
    const h = String(href || '').trim();
    const full = h.startsWith('//') ? `https:${h}` : h;
    const t = LINKS_IN_APP ? parseGhUrl(full) : null;
    if (t) {
      setTarget(t);
      return Promise.resolve();
    }
    return isGhHost(full) ? openExternal(full) : Linking.openURL(full);
  }, []);
  const close = () => setTarget(null);
  let layer = null;
  if (target && target.type === 'thread') {
    layer = (
      <ThreadScreen target={{ owner: target.owner, name: target.name, number: target.number }} token={token} onClose={close} />
    );
  } else if (target && target.type === 'repo') {
    layer = (
      <RepoScreen
        repo={{ owner: target.owner, name: target.name, desc: '', lang: '', stars: null, forks: null, isPrivate: false }}
        token={token}
        starredSet={starredSet}
        onToggleStar={onToggleStar}
        onClose={close}
      />
    );
  } else if (target && target.type === 'user') {
    layer = <OwnerScreen login={target.login} token={token} starredSet={starredSet} onToggleStar={onToggleStar} onClose={close} />;
  }
  return { open, layer };
}

let INITIAL_LINK_DONE = false;
function GhIncomingLinks() {
  const gh = useGhLinks();
  const openRef = useRef(gh.open);
  openRef.current = gh.open;
  const lastFwd = useRef({ url: '', t: 0 });
  useEffect(() => {
    const go = (u) => {
      if (!u || !isGhHost(u)) return;
      if (LINKS_IN_APP && parseGhUrl(u)) {
        openRef.current(u).catch(() => {});
        return;
      }
      const now = Date.now();
      if (lastFwd.current.url === u && now - lastFwd.current.t < 4000) return;
      lastFwd.current = { url: u, t: now };
      openExternal(u).catch(() => {});
    };
    if (!INITIAL_LINK_DONE) {
      INITIAL_LINK_DONE = true;
      Linking.getInitialURL().then(go).catch(() => {});
    }
    const sub = Linking.addEventListener('url', (e) => go(e && e.url));
    return () => sub.remove();
  }, []);
  return gh.layer;
}

const OCTOGIT_LATEST_URL = 'https://github.com/akosdevhu/OctoGit/releases/latest';
const OCTOGIT_DISCORD_URL = 'https://discord.gg/hHKrJB62Ah';
const UPDATE_TEST = true;
const UPDATE_TEST_OTA = {
  kind: 'ota',
  test: true,
  id: 'teszt0000-0000',
  tag: 'ota-teszt',
  version: '9.9.9',
  createdAt: new Date().toISOString(),
  changelogHu: '- Új Frissítés ablak a változásnaplóval\n- Felfelé húzással összezárható értesítés\n- Apróbb hibajavítások',
  changelogEn: '- New Update window with a changelog\n- Update notice can be collapsed with an upward swipe\n- Minor bug fixes',
};

const verParts = (t) => {
  const m = String(t || '').match(/\d+(?:\.\d+)*/);
  return m ? m[0].split('.').map(Number) : null;
};
const verGt = (a, b) => {
  const x = verParts(a);
  const y = verParts(b);
  if (!x || !y) return false;
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const p = x[i] || 0;
    const q = y[i] || 0;
    if (p !== q) return p > q;
  }
  return false;
};

function otaFromManifest(m) {
  if (!m) return null;
  const cfg = (m.extra && m.extra.expoClient) || {};
  const ex = cfg.extra || {};
  const id = String(m.id || '');
  return {
    kind: 'ota',
    id,
    tag: `ota-${id}`,
    version: cfg.version ? String(cfg.version) : '',
    createdAt: m.createdAt || '',
    changelogHu: ex.changelog || '',
    changelogEn: ex.changelogEn || '',
  };
}
const changelogLines = (v) =>
  (Array.isArray(v) ? v : String(v || '').split(/\r?\n/))
    .map((x) => String(x).replace(/^\s*(?:[-*•]\s+)/, '').trim())
    .filter(Boolean);
const updLabel = (u) => {
  if (!u) return '';
  if (u.kind !== 'ota') return u.tag || '';
  return u.version ? `v${u.version}` : fmtDate(u.createdAt) || String(u.id || '').slice(0, 8);
};

async function fetchLatestOctogit() {
  try {
    const res = await fetch('https://api.github.com/repos/akosdevhu/OctoGit/releases/latest', {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) return null;
    const d = await res.json();
    return d && d.tag_name ? { tag: d.tag_name, url: d.html_url || OCTOGIT_LATEST_URL } : null;
  } catch (e) {
    return null;
  }
}

function UpdateScreen({ visible, onClose, update, checking, checkedAt, onCheck, onInstall, onOpenRelease }) {
  useLang();
  const [busy, setBusy] = useState(false);
  const cur = appVersion();
  const isOta = !!update && update.kind === 'ota';
  const lines = isOta ? changelogLines(CUR_LANG === 'en' && update.changelogEn ? update.changelogEn : update.changelogHu) : [];
  const date = isOta ? fmtDate(update.createdAt) : '';
  const newLabel = updLabel(update);

  const install = async () => {
    if (busy || !isOta) return;
    setBusy(true);
    try {
      await onInstall();
      if (update.test) {
        appAlert(T2('Teszt', 'Test'), T2('Éles buildben itt újraindulna az app az új verzióval.', 'In a real build the app would restart with the new version here.'));
        onClose();
      }
    } catch (e) {
      appAlert(
        T2('Nem sikerült telepíteni', 'Could not install'),
        (e && e.message) || T2('Ellenőrizd a kapcsolatot, és próbáld újra.', 'Check your connection and try again.')
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <SetShell visible={visible} title={T2('Frissítés', 'Update')} onClose={onClose} grow>
      {update ? (
        <View style={{ alignItems: 'center', marginTop: 8, marginBottom: 24 }}>
          <View style={styles.updScreenIcon}>
            <Ionicons name="cloud-download-outline" size={40} color="#000" />
          </View>
          <Text style={styles.profileName}>{T2('Új frissítés érhető el', 'A new update is available')}</Text>
          <Text style={[styles.profileLogin, { textAlign: 'center', paddingHorizontal: 32 }]}>
            {isOta
              ? T2('Az új verzió letöltődik, majd az app újraindul.', 'The new version downloads, then the app restarts.')
              : T2('Új kiadás készült az OctoGitből.', 'A new OctoGit release is out.')}
          </Text>
        </View>
      ) : (
        <View style={styles.updUpToDate}>
          <View style={styles.updLogoWrap}>
            <Image source={OCTOGIT_LOGO} style={{ width: 96, height: 96 }} resizeMode="contain" />
            <View style={styles.updCheckBadge}>
              <Ionicons name="checkmark" size={20} color="#fff" />
            </View>
          </View>
          <Text style={styles.updUpTitle}>{T2('Naprakész vagy', "You're up to date")}</Text>
          <Text style={[styles.profileLogin, { textAlign: 'center', paddingHorizontal: 40, marginTop: 6, lineHeight: 20 }]}>
            {T2('Az OctoGit legújabb verzióját használod. Minden újdonság már rajtad van.', 'You are using the latest version of OctoGit. Everything new is already on your phone.')}
          </Text>
          <View style={styles.updVerPill}>
            <Text style={styles.updVerPillText}>{cur ? `v${cur}` : 'OctoGit'}</Text>
          </View>
          {OTA_ENABLED && !!checkedAt && (
            <Text style={styles.updCheckedAt}>
              {T2('Utoljára ellenőrizve', 'Last checked')}
              {` ${String(checkedAt.getHours()).padStart(2, '0')}:${String(checkedAt.getMinutes()).padStart(2, '0')}`}
            </Text>
          )}
          {!OTA_ENABLED && (
            <Text style={styles.updCheckedAt}>
              {T2('Az OTA frissítések csak a telepített (éles) buildben működnek.', 'OTA updates only work in an installed (release) build.')}
            </Text>
          )}
        </View>
      )}

      {!!update && (
      <SetGroup title={T2('Verzió', 'Version')}>
        <View style={styles.setRow}>
          <Text style={[styles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{T2('Jelenlegi verzió', 'Current version')}</Text>
          <Text style={{ color: C.muted, fontSize: 15 }}>{cur ? `v${cur}` : '–'}</Text>
        </View>
        {!!update && (
          <View style={styles.setRow}>
            <Text style={[styles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{T2('Új verzió', 'New version')}</Text>
            <Text style={{ color: '#4ade80', fontSize: 15, fontWeight: '700' }}>{newLabel || '–'}</Text>
          </View>
        )}
        {!!date && (
          <View style={styles.setRow}>
            <Text style={[styles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{T2('Kiadva', 'Released')}</Text>
            <Text style={{ color: C.muted, fontSize: 15 }}>{date}</Text>
          </View>
        )}
        {isOta && !!update.id && (
          <View style={styles.setRow}>
            <Text style={[styles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{T2('Azonosító', 'Update ID')}</Text>
            <Text style={{ color: C.muted, fontSize: 15 }}>{String(update.id).slice(0, 8)}</Text>
          </View>
        )}
      </SetGroup>
      )}

      {isOta && (
        <View style={styles.setGroupWrap}>
          <Text style={styles.setGroupTitle}>{T2('Változások', "What's new")}</Text>
          <View style={[styles.setGroup, { paddingHorizontal: 14, paddingVertical: 12 }]}>
            {lines.length > 0 ? (
              lines.map((l, i) => (
                <View key={i} style={styles.updLine}>
                  <View style={styles.updDot} />
                  <Text style={styles.updLineText}>{l}</Text>
                </View>
              ))
            ) : (
              <Text style={{ color: C.muted, fontSize: 14 }}>
                {T2('Ehhez a frissítéshez nincs megadva változásnapló.', 'No changelog was provided for this update.')}
              </Text>
            )}
          </View>
        </View>
      )}

      <View style={{ flex: 1 }} />
      <View style={{ paddingHorizontal: 16 }}>
        {isOta ? (
          <>
            <Btn style={[styles.primaryBtn, styles.updInstallBtn, styles.updBlueBtn, busy && { opacity: 0.6 }]} onPress={install} activeOpacity={0.85}>
              {busy && <ActivityIndicator color="#fff" style={{ marginRight: 10 }} />}
              <Text style={[styles.primaryBtnText, { color: '#fff' }]}>{busy ? T2('Letöltés…', 'Downloading…') : T2('Telepítés', 'Install')}</Text>
              <GlassSheen r={SQ} />
            </Btn>
            <Text style={[styles.setFooter, { textAlign: 'center', paddingTop: 10 }]}>
              {T2('A telepítés után az app újraindul.', 'The app restarts after installing.')}
            </Text>
            {!busy && (
              <Btn style={{ alignItems: 'center', padding: 14 }} onPress={onClose} activeOpacity={0.6}>
                <Text style={{ color: C.muted, fontSize: 15, fontWeight: '600' }}>{T2('Később', 'Later')}</Text>
              </Btn>
            )}
          </>
        ) : update ? (
          <Btn style={[styles.primaryBtn, styles.updInstallBtn]} onPress={onOpenRelease} activeOpacity={0.85}>
            <Text style={styles.primaryBtnText}>{T2('Megnyitás GitHubon', 'Open on GitHub')}</Text>
          </Btn>
        ) : OTA_ENABLED ? (
          <Btn style={[styles.primaryBtn, styles.updInstallBtn, checking && { opacity: 0.6 }]} onPress={checking ? undefined : onCheck} activeOpacity={0.85}>
            {checking && <ActivityIndicator color={C.text} style={{ marginRight: 10 }} />}
            <Text style={styles.primaryBtnText}>{checking ? T2('Keresés…', 'Checking…') : T2('Frissítések keresése', 'Check for updates')}</Text>
          </Btn>
        ) : null}
      </View>
    </SetShell>
  );
}

// ───────────────────────── Flappy Octo: Deep Dive (rejtett minijáték a Névjegyben) ─────────────────────────
const OCTO_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_octoflap.json` : null;
let OCTO_BEST = 0;
async function loadOctoBest() {
  if (OCTO_FILE) {
    try {
      const v = JSON.parse(await FS.readAsStringAsync(OCTO_FILE));
      if (typeof v === 'number' && v > OCTO_BEST) OCTO_BEST = v;
    } catch (e) {}
  }
  return OCTO_BEST;
}
function saveOctoBest(n) {
  OCTO_BEST = n;
  if (OCTO_FILE) FS.writeAsStringAsync(OCTO_FILE, JSON.stringify(n)).catch(() => {});
}

// Nyilvános (online) ranglista – Cloudflare Worker + D1.
// Írd át a saját Worker címedre (a végén NE legyen perjel).
const OCTO_LB_URL = 'https://octogit-leaderboard.octoleader.workers.dev';
async function submitOctoScore(token, score) {
  if (!token || !OCTO_LB_URL || OCTO_LB_URL.includes('IDE-A-WORKERED')) return false;
  try {
    const res = await fetch(`${OCTO_LB_URL}/score`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ score }),
    });
    return res.ok;
  } catch (e) {
    return false;
  }
}
async function fetchOctoBoard() {
  if (!OCTO_LB_URL || OCTO_LB_URL.includes('IDE-A-WORKERED')) return null;
  try {
    const res = await fetch(`${OCTO_LB_URL}/leaderboard`);
    if (!res.ok) return null;
    const d = await res.json();
    if (!Array.isArray(d)) return null;
    return d.map((x) => ({ id: x.username, name: x.username, score: x.score, ts: x.updated_at || Date.now() }));
  } catch (e) {
    return null;
  }
}

let HapticsLib = null;
try {
  HapticsLib = require('expo-haptics');
} catch (e) {
  HapticsLib = null;
}
function octoBuzz(kind) {
  try {
    const H = HapticsLib;
    if (H && H.impactAsync) {
      const I = H.ImpactFeedbackStyle || {};
      const N = H.NotificationFeedbackType || {};
      const go = (pr) => {
        if (pr && pr.catch) pr.catch(() => {});
      };
      if (kind === 'flap') go(H.impactAsync(I.Light));
      else if (kind === 'score') go(H.impactAsync(I.Medium));
      else if (kind === 'hit') {
        go(H.notificationAsync(N.Error));
        setTimeout(() => go(H.impactAsync(I.Heavy)), 110);
      } else if (kind === 'ground') {
        go(H.impactAsync(I.Heavy));
        setTimeout(() => go(H.impactAsync(I.Light)), 90);
      } else if (kind === 'best') go(H.notificationAsync(N.Success));
      return;
    }
    if (kind === 'hit' || kind === 'ground') Vibration.vibrate(Platform.OS === 'android' ? [0, 70, 45, 120] : undefined);
    else if (kind === 'score' && Platform.OS === 'android') Vibration.vibrate(12);
  } catch (e) {}
}

// <octo-logic>
const OCTO_TILE = 56;
const OCTO_FG_TILE = 260;
const OCTO_HILL_TILE = 200;
const octoClamp = (v, a, b) => Math.max(a, Math.min(b, v));
const octoRand = (idx) => (n) => {
  const x = Math.sin((idx + 1) * 12.9898 + n * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

function octoDims(W, H) {
  const GH = Math.round(Math.max(60, Math.min(104, H * 0.11)));
  const PH = H - GH;
  const u = octoClamp(PH / 640, 0.75, 1.5);
  const size = Math.round(62 * u);
  const lh = Math.round(size * OCTO_SPRITE_RATIO);
  return {
    W,
    H,
    GH,
    PH,
    u,
    size,
    lh,
    ox: Math.round(W * 0.3),
    hitR: size * 0.27,
    pipeW: Math.round(72 * u),
    bodyW: Math.round(62 * u),
    capH: Math.round(28 * u),
    gap: Math.round(152 * u),
    spacing: Math.round(215 * u),
    speed: 146 * u,
    grav: 1550 * u,
    flapV: 440 * u,
    maxFall: 780 * u,
    maxDelta: 175 * u,
  };
}

function octoMakeBubbles(d) {
  const list = [];
  for (let i = 0; i < 16; i++) {
    list.push({
      x: Math.random() * d.W,
      y: Math.random() * d.PH,
      r: (3 + Math.random() * 7) * d.u,
      vy: (22 + Math.random() * 38) * d.u,
      ph: Math.random() * 6.28,
      sp: 1 + Math.random() * 1.5,
      amp: (3 + Math.random() * 7) * d.u,
      o: 0.35 + Math.random() * 0.4,
    });
  }
  return list;
}

function octoMakeFish(d) {
  const palette = ['#0a4f8f', '#0d6aa8', '#164e86', '#0b5f9c'];
  const list = [];
  for (let i = 0; i < 7; i++) {
    const dir = Math.random() < 0.5 ? -1 : 1;
    list.push({
      x: Math.random() * d.W,
      y: d.PH * (0.08 + Math.random() * 0.62),
      w: Math.round((20 + Math.random() * 28) * d.u),
      vx: dir * (14 + Math.random() * 30) * d.u,
      dir,
      o: 0.22 + Math.random() * 0.3,
      c: palette[i % palette.length],
    });
  }
  return list;
}

function octoScroll(s, dx) {
  s.groundX += dx;
  s.hillF += dx * 0.05;
  s.hillA += dx * 0.12;
  s.kelpX += dx * 0.2;
  s.hillB += dx * 0.3;
  s.fgX += dx * 1.45;
}

function octoNewGame(d, prev) {
  return {
    phase: 'ready',
    t: 0,
    y: d.PH * 0.45,
    vy: 0,
    rot: 0,
    pose: 0,
    flapT: 0,
    pipes: [],
    score: 0,
    groundX: 0,
    hillA: 0,
    hillB: 0,
    hillF: 0,
    kelpX: 0,
    fgX: 0,
    fish: prev && prev.fish && prev.fish.length ? prev.fish : octoMakeFish(d),
    bubbles: prev && prev.bubbles && prev.bubbles.length ? prev.bubbles : octoMakeBubbles(d),
    burst: [],
    deadAt: 0,
    panel: false,
    isNew: false,
  };
}

function octoBurst(s, d, n) {
  for (let i = 0; i < n; i++) {
    if (s.burst.length > 24) s.burst.shift();
    const life = 0.55 + Math.random() * 0.5;
    s.burst.push({
      x: d.ox - d.size * 0.15 + (Math.random() - 0.5) * d.size * 0.5,
      y: s.y + d.size * 0.2 + (Math.random() - 0.5) * d.size * 0.3,
      r: (2 + Math.random() * 3.5) * d.u,
      vx: -(d.speed * 0.4) + (Math.random() - 0.5) * 30 * d.u,
      vy: -(50 + Math.random() * 90) * d.u,
      life,
      max: life,
    });
  }
}

function octoCircleRect(cx, cy, r, rx, ry, rw, rh) {
  const nx = Math.max(rx, Math.min(cx, rx + rw));
  const ny = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - nx;
  const dy = cy - ny;
  return dx * dx + dy * dy < r * r;
}

function octoHitsPipe(s, d, p) {
  if (p.x > d.ox + d.hitR + 2 || p.x + d.pipeW < d.ox - d.hitR - 2) return false;
  const inset = (d.pipeW - d.bodyW) / 2;
  const gapBot = p.top + d.gap;
  const cx = d.ox;
  const cy = s.y;
  const r = d.hitR;
  return (
    octoCircleRect(cx, cy, r, p.x + inset, -3000, d.bodyW, 3000 + p.top - d.capH) ||
    octoCircleRect(cx, cy, r, p.x, p.top - d.capH, d.pipeW, d.capH) ||
    octoCircleRect(cx, cy, r, p.x, gapBot, d.pipeW, d.capH) ||
    octoCircleRect(cx, cy, r, p.x + inset, gapBot + d.capH, d.bodyW, 3000)
  );
}

// A cső szilárd: a polip nem eshet át rajta (halál után sem).
// A polip x-e fix, ezért az oldalirányú kitolást a (ilyenkor álló) csövek eltolásával oldjuk meg.
function octoResolvePipes(s, d) {
  const r = d.hitR;
  const inset = (d.pipeW - d.bodyW) / 2;
  for (let iter = 0; iter < 2; iter++) {
    for (let i = 0; i < s.pipes.length; i++) {
      const p = s.pipes[i];
      if (p.x > d.ox + r + 2 || p.x + d.pipeW < d.ox - r - 2) continue;
      const gapBot = p.top + d.gap;
      const rects = [
        [p.x + inset, -3000, d.bodyW, 3000 + p.top - d.capH],
        [p.x, p.top - d.capH, d.pipeW, d.capH],
        [p.x, gapBot, d.pipeW, d.capH],
        [p.x + inset, gapBot + d.capH, d.bodyW, 3000],
      ];
      for (let k = 0; k < rects.length; k++) {
        const rc = rects[k];
        const cx = d.ox;
        const cy = s.y;
        const nx = Math.max(rc[0], Math.min(cx, rc[0] + rc[2]));
        const ny = Math.max(rc[1], Math.min(cy, rc[1] + rc[3]));
        const ddx = cx - nx;
        const ddy = cy - ny;
        const dist2 = ddx * ddx + ddy * ddy;
        if (dist2 >= r * r) continue;
        let px = 0;
        let py = 0;
        if (dist2 > 0.0001) {
          const dist = Math.sqrt(dist2);
          px = (ddx / dist) * (r - dist);
          py = (ddy / dist) * (r - dist);
        } else {
          py = rc[1] - r - cy; // középpont a csőben: kitoljuk felfelé
        }
        s.y += py;
        if (py < 0 && s.vy > 0) s.vy = 0;
        if (py > 0 && s.vy < 0) s.vy = 0;
        if (px !== 0) {
          for (let j = 0; j < s.pipes.length; j++) s.pipes[j].x -= px;
        }
      }
    }
  }
  if (s.y + r > d.PH) s.y = d.PH - r;
}

function octoSpawnPipe(s, d) {
  const margin = Math.round(56 * d.u) + d.capH;
  const minTop = margin;
  const maxTop = d.PH - d.gap - margin;
  const last = s.pipes[s.pipes.length - 1];
  let top = minTop + Math.random() * (maxTop - minTop);
  if (last) top = octoClamp(top, last.top - d.maxDelta, last.top + d.maxDelta);
  top = octoClamp(top, minTop, maxTop);
  s.nextId = (s.nextId || 0) + 1;
  s.pipes.push({ id: s.nextId, x: last ? last.x + d.spacing : d.W + 20, top, passed: false });
}

function octoDie(s, d, fx, ground) {
  s.phase = 'dead';
  s.deadAt = s.t;
  s.flapT = 0;
  s.vy = ground ? 0 : Math.max(s.vy, 0);
  octoBurst(s, d, 9);
  if (s.score > OCTO_BEST) {
    s.isNew = true;
    saveOctoBest(s.score);
  }
  fx.onDie(ground, s.score);
}

function octoFlap(s, d) {
  s.vy = -d.flapV;
  s.flapT = 0.22;
  octoBurst(s, d, 3);
}

function stepOcto(s, d, dt, fx) {
  s.t += dt;
  const { W, PH, u } = d;

  for (let i = 0; i < s.bubbles.length; i++) {
    const b = s.bubbles[i];
    b.y -= b.vy * dt;
    b.ph += b.sp * dt;
    if (b.y < -b.r * 2) {
      b.y = PH + b.r * 2 + Math.random() * 40;
      b.x = Math.random() * W;
    }
  }
  for (let i = 0; i < s.fish.length; i++) {
    const f = s.fish[i];
    f.x += f.vx * dt;
    if (f.x < -f.w * 2) {
      f.x = W + f.w;
      f.y = PH * (0.08 + Math.random() * 0.62);
    } else if (f.x > W + f.w * 2) {
      f.x = -f.w;
      f.y = PH * (0.08 + Math.random() * 0.62);
    }
  }
  for (let i = s.burst.length - 1; i >= 0; i--) {
    const b = s.burst[i];
    b.life -= dt;
    if (b.life <= 0) {
      s.burst.splice(i, 1);
      continue;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  if (s.flapT > 0) s.flapT = Math.max(0, s.flapT - dt);

  if (s.phase === 'ready') {
    s.y = PH * 0.45 + Math.sin(s.t * 3.4) * 7 * u;
    s.rot = 0;
    s.pose = Math.floor(s.t * 3) % 2;
    octoScroll(s, d.speed * 0.6 * dt);
    return;
  }

  const r = d.hitR;
  if (s.phase === 'play') {
    s.vy = Math.min(s.vy + d.grav * dt, d.maxFall);
    s.y += s.vy * dt;
    if (s.y - r < 0) {
      s.y = r;
      if (s.vy < 0) s.vy = 0;
    }
    const dx = d.speed * dt;
    octoScroll(s, dx);
    for (let i = 0; i < s.pipes.length; i++) s.pipes[i].x -= dx;
    while (s.pipes.length && s.pipes[0].x + d.pipeW < -8) s.pipes.shift();
    const last = s.pipes[s.pipes.length - 1];
    if (!last || last.x + d.spacing <= W + 40 * u) octoSpawnPipe(s, d);

    for (let i = 0; i < s.pipes.length; i++) {
      const p = s.pipes[i];
      if (!p.passed && p.x + d.pipeW / 2 < d.ox) {
        p.passed = true;
        s.score += 1;
        fx.onScore(s.score);
      }
    }
    s.rot = octoClamp((s.vy / u) * 0.1, -26, 72);
    s.pose = s.flapT > 0 ? 1 : 0;

    if (s.y + r >= PH) {
      s.y = PH - r;
      octoDie(s, d, fx, true);
      return;
    }
    for (let i = 0; i < s.pipes.length; i++) {
      if (octoHitsPipe(s, d, s.pipes[i])) {
        octoDie(s, d, fx, false);
        return;
      }
    }
    return;
  }

  // dead
  s.vy = Math.min(s.vy + d.grav * dt, d.maxFall);
  if (s.y + r < PH) {
    s.y += s.vy * dt;
    octoResolvePipes(s, d);
    if (s.y + r >= PH) {
      s.y = PH - r;
      s.vy = 0;
    }
  }
  s.rot += (90 - s.rot) * Math.min(1, dt * 6);
  s.pose = 0;
  if (!s.panel && s.t - s.deadAt > 0.7) {
    s.panel = true;
    fx.onPanel(s.isNew);
  }
}
// </octo-logic>

const OctoPipePart = React.memo(function OctoPipePart({ left, top, w, h, cap, shade }) {
  return (
    <View
      style={{
        position: 'absolute',
        left,
        top,
        width: w,
        height: h,
        backgroundColor: '#73bf2e',
        borderWidth: 3,
        borderColor: '#2f5a12',
        borderRadius: cap ? 5 : 0,
        overflow: 'hidden',
      }}
    >
      <View style={{ position: 'absolute', left: 5, top: 0, bottom: 0, width: 9, backgroundColor: '#a8e86a' }} />
      <View style={{ position: 'absolute', left: 16, top: 0, bottom: 0, width: 4, backgroundColor: 'rgba(255,255,255,0.14)' }} />
      <View style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 14, backgroundColor: '#56902a' }} />
      <View style={{ position: 'absolute', right: 14, top: 0, bottom: 0, width: 8, backgroundColor: 'rgba(40,80,10,0.28)' }} />
      {shade === 'bottom' && <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 12, backgroundColor: 'rgba(0,25,0,0.3)' }} />}
      {shade === 'top' && <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 12, backgroundColor: 'rgba(0,25,0,0.3)' }} />}
    </View>
  );
});

const OCTO_RAYS = [
  [0.06, 22, 0.32, 0.18],
  [0.22, 34, 0.42, 0.24],
  [0.41, 18, 0.3, 0.16],
  [0.58, 40, 0.46, 0.26],
  [0.76, 24, 0.34, 0.2],
  [0.92, 30, 0.4, 0.22],
];
const OctoBackdrop = React.memo(function OctoBackdrop({ w, h }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={w} height={h}>
        <Defs>
          <LinearGradient id="octoflapSea" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#7fdcff" />
            <Stop offset="0.3" stopColor="#35aee6" />
            <Stop offset="0.65" stopColor="#1670b8" />
            <Stop offset="1" stopColor="#08376f" />
          </LinearGradient>
          <LinearGradient id="octoflapRay" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#ffffff" stopOpacity="0.34" />
            <Stop offset="0.7" stopColor="#ffffff" stopOpacity="0.05" />
            <Stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </LinearGradient>
          <LinearGradient id="octoflapSurf" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#ffffff" stopOpacity="0.5" />
            <Stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </LinearGradient>
          <RadialGradient id="octoflapVig" cx="50%" cy="42%" r="78%">
            <Stop offset="0.5" stopColor="#021a3d" stopOpacity="0" />
            <Stop offset="1" stopColor="#021a3d" stopOpacity="0.6" />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={w} height={h} fill="url(#octoflapSea)" />
        {OCTO_RAYS.map((r, i) => {
          const x0 = w * r[0];
          const tw = r[1] * (w / 390);
          const slant = h * r[2];
          return (
            <Path
              key={i}
              d={`M${x0} 0 L${x0 + tw} 0 L${x0 + tw * 3.2 + slant} ${h * 0.92} L${x0 - tw * 0.6 + slant} ${h * 0.92} Z`}
              fill="url(#octoflapRay)"
              opacity={r[3] + 0.3}
            />
          );
        })}
        <Rect x={0} y={0} width={w} height={h * 0.14} fill="url(#octoflapSurf)" />
        <Rect x={0} y={0} width={w} height={h} fill="url(#octoflapVig)" />
      </Svg>
    </View>
  );
});

const OctoFog = React.memo(function OctoFog({ w, ph }) {
  const hh = Math.round(ph * 0.55);
  return (
    <View style={{ position: 'absolute', left: 0, top: ph - hh, width: w, height: hh }} pointerEvents="none">
      <Svg width={w} height={hh}>
        <Defs>
          <LinearGradient id="octoflapFog" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#3fa9e6" stopOpacity="0" />
            <Stop offset="1" stopColor="#3fa9e6" stopOpacity="0.42" />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={w} height={hh} fill="url(#octoflapFog)" />
      </Svg>
    </View>
  );
});

const OctoFish = React.memo(function OctoFish({ w, color }) {
  return (
    <Svg width={w} height={w / 2} viewBox="0 0 40 20">
      <Path d="M2 10 C8 1.5 22 1.5 30 10 C22 18.5 8 18.5 2 10 Z" fill={color} />
      <Path d="M28 10 L39 2.5 L39 17.5 Z" fill={color} />
      <Circle cx={8} cy={8.4} r={1.3} fill="#bfe8ff" opacity={0.8} />
    </Svg>
  );
});

const OctoKelp = React.memo(function OctoKelp({ idx, w, h, color, sw, count }) {
  const r = octoRand(idx);
  const paths = [];
  for (let i = 0; i < count; i++) {
    const x = 14 + r(i * 3 + 1) * (w - 28);
    const hh = h * (0.5 + 0.5 * r(i * 3 + 2));
    const sway = (r(i * 3 + 3) - 0.5) * 40;
    paths.push(
      `M${x.toFixed(1)} ${h} C${(x - 18 + sway * 0.3).toFixed(1)} ${(h - hh * 0.35).toFixed(1)} ${(x + 18 + sway).toFixed(1)} ${(h - hh * 0.65).toFixed(1)} ${(x + sway * 0.5).toFixed(1)} ${(h - hh).toFixed(1)}`
    );
  }
  return (
    <Svg width={w} height={h}>
      {paths.map((dd, i) => (
        <Path key={i} d={dd} stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none" />
      ))}
    </Svg>
  );
});

const OctoHill = React.memo(function OctoHill({ idx, maxH, color }) {
  const r = octoRand(idx);
  const w = Math.round(OCTO_HILL_TILE * (0.7 + r(1) * 0.3));
  const h = Math.min(maxH, Math.round(w * (0.22 + 0.26 * r(2))));
  const left = Math.round(r(3) * (OCTO_HILL_TILE - w));
  return (
    <View style={{ width: OCTO_HILL_TILE, height: maxH, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', left, top: maxH - h, width: w, height: w, borderRadius: w / 2, backgroundColor: color }} />
    </View>
  );
});

const OctoGroundTile = React.memo(function OctoGroundTile({ idx, gh }) {
  const r = octoRand(idx);
  const weed = r(9) > 0.78;
  const stones = [0, 1, 2].map((k) => ({
    left: Math.round(r(10 + k) * (OCTO_TILE - 18)),
    top: 46 + 12 + Math.round(r(20 + k) * Math.max(8, gh - 36)),
    w: Math.round(8 + r(30 + k) * 10),
    h: Math.round(5 + r(40 + k) * 4),
  }));
  return (
    <View style={{ width: OCTO_TILE, height: gh + 46 }}>
      {weed && (
        <View style={{ position: 'absolute', left: Math.round(r(5) * (OCTO_TILE - 30)), top: 0 }}>
          <Svg width={30} height={46} viewBox="0 0 30 46">
            <Path d="M8 46 C2 34 14 28 8 12" stroke="#1f7a44" strokeWidth={4.5} strokeLinecap="round" fill="none" />
            <Path d="M22 46 C16 36 27 30 22 16" stroke="#1f7a44" strokeWidth={4.5} strokeLinecap="round" fill="none" />
            <Path d="M15 46 C9 32 21 24 15 4" stroke="#2e9e5b" strokeWidth={4.5} strokeLinecap="round" fill="none" />
          </Svg>
        </View>
      )}
      {stones.map((st, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: st.left,
            top: st.top,
            width: st.w,
            height: st.h,
            borderRadius: st.h,
            backgroundColor: i === 1 ? '#b8924a' : '#c7a45e',
          }}
        />
      ))}
    </View>
  );
});

const octoShadow = {
  textShadowColor: 'rgba(0,0,0,0.55)',
  textShadowOffset: { width: 0, height: 2 },
  textShadowRadius: 5,
};
const octoStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0b4f94', overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 },
  center: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  score: { color: '#fff', fontSize: 68, fontWeight: '900', ...octoShadow },
  title: { color: '#fff', fontSize: 40, fontWeight: '900', letterSpacing: 1, ...octoShadow },
  subtitle: { color: '#bfe8ff', fontSize: 15, fontWeight: '800', letterSpacing: 7, marginTop: 2, ...octoShadow },
  hint: { color: '#fff', fontSize: 18, fontWeight: '700', ...octoShadow },
  boardRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7, paddingHorizontal: 8, borderRadius: 10, gap: 10 },
  rank: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  rankTxt: { fontSize: 13, fontWeight: '900' },
  boardName: { flex: 1, color: '#fff', fontSize: 15, fontWeight: '700' },
  boardDate: { color: '#7fb8e0', fontSize: 12, fontWeight: '600' },
  boardScore: { color: '#fff', fontSize: 18, fontWeight: '900', minWidth: 34, textAlign: 'right' },
  bestTxt: { color: '#d8f1ff', fontSize: 15, fontWeight: '700', marginTop: 8, ...octoShadow },
  card: {
    width: 290,
    maxWidth: '88%',
    backgroundColor: 'rgba(6,38,78,0.94)',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#7fd0ff',
    paddingVertical: 20,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  cardTitle: { color: '#fff', fontSize: 24, fontWeight: '800', marginBottom: 14 },
  statRow: { flexDirection: 'row', alignSelf: 'stretch', justifyContent: 'space-around', marginBottom: 6 },
  statBox: { alignItems: 'center', minWidth: 90 },
  statLabel: { color: '#9fd8ff', fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  statVal: { color: '#fff', fontSize: 42, fontWeight: '900', marginTop: 2 },
  badge: { backgroundColor: '#ffd54a', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 3, marginTop: 4 },
  badgeTxt: { color: '#4a3500', fontSize: 12, fontWeight: '900', letterSpacing: 0.5 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 18, alignSelf: 'stretch' },
  btnMain: { flex: 1, height: 46, borderRadius: 14, backgroundColor: '#4ade80', alignItems: 'center', justifyContent: 'center' },
  btnMainTxt: { color: '#06260f', fontSize: 16, fontWeight: '800' },
  btnSide: { flex: 1, height: 46, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  btnSideTxt: { color: '#fff', fontSize: 16, fontWeight: '700' },
});

function octoMedal(n) {
  if (n >= 40) return '#e5f2ff';
  if (n >= 30) return '#ffd54a';
  if (n >= 20) return '#d3dbe0';
  if (n >= 10) return '#d98c4a';
  return null;
}

function OctoGame({ visible, onClose, token }) {
  useLang();
  const insets = useInsets();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [, setTick] = useState(0);
  const g = useRef(null);
  const dm = useRef(null);
  const flash = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const panelAnim = useRef(new Animated.Value(0)).current;
  const hintAnim = useRef(new Animated.Value(1)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const me = useMe();
  const nameRef = useRef('');
  nameRef.current = me || T2('Te', 'You');
  const tokenRef = useRef(null);
  tokenRef.current = token || null;
  const [board, setBoard] = useState(false);
  const [rows, setRows] = useState([]);
  const [boardOnline, setBoardOnline] = useState(null); // null = tölt, true = online, false = nem elérhető

  const fx = useMemo(
    () => ({
      onScore: () => {
        octoBuzz('score');
        pop.setValue(1);
        Animated.sequence([
          Animated.timing(pop, { toValue: 1.3, duration: 70, useNativeDriver: true }),
          Animated.timing(pop, { toValue: 1, duration: 140, useNativeDriver: true }),
        ]).start();
      },
      onDie: (ground, score) => {
        octoBuzz(ground ? 'ground' : 'hit');
        if (score > 0) {
          submitOctoScore(tokenRef.current, score);
        }
        shake.setValue(0);
        Animated.sequence(
          [16, -14, 11, -9, 6, -4, 2, 0].map((v) => Animated.timing(shake, { toValue: v, duration: 38, useNativeDriver: true }))
        ).start();
        flash.setValue(0.85);
        Animated.timing(flash, { toValue: 0, duration: 320, useNativeDriver: true }).start();
      },
      onPanel: (isNew) => {
        if (isNew) octoBuzz('best');
        panelAnim.setValue(0);
        Animated.timing(panelAnim, {
          toValue: 1,
          duration: 380,
          easing: Easing.out(Easing.back(1.4)),
          useNativeDriver: true,
        }).start();
      },
    }),
    [flash, pop, panelAnim, shake]
  );

  useEffect(() => {
    if (!visible) return undefined;
    loadOctoBest().then(() => setTick((n) => (n + 1) % 1000000));
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(hintAnim, { toValue: 0.35, duration: 700, useNativeDriver: true }),
        Animated.timing(hintAnim, { toValue: 1, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [visible, hintAnim]);

  useEffect(() => {
    if (!visible || !size.w || !size.h) return undefined;
    const d = octoDims(size.w, size.h);
    dm.current = d;
    g.current = octoNewGame(d, null);
    flash.setValue(0);
    panelAnim.setValue(0);
    pop.setValue(1);
    let raf = 0;
    let last = 0;
    let alive = true;
    const loop = (now) => {
      if (!alive) return;
      const dt = last ? Math.min((now - last) / 1000, 0.034) : 0.016;
      last = now;
      stepOcto(g.current, dm.current, dt, fx);
      setTick((n) => (n + 1) % 1000000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [visible, size.w, size.h, fx, flash, panelAnim, pop]);

  const onTap = () => {
    const s = g.current;
    const d = dm.current;
    if (!s || !d) return;
    if (s.phase === 'ready') s.phase = 'play';
    if (s.phase === 'play') {
      octoFlap(s, d);
      octoBuzz('flap');
    }
  };
  const again = () => {
    if (!dm.current) return;
    g.current = octoNewGame(dm.current, g.current);
    panelAnim.setValue(0);
    flash.setValue(0);
  };
  const openBoard = () => {
    setBoardOnline(null);
    fetchOctoBoard().then((online) => {
      if (online) {
        setRows(online);
        setBoardOnline(true);
      } else {
        setBoardOnline(false);
      }
    });
    setBoard(true);
  };

  if (!visible) return null;

  const s = g.current;
  const d = dm.current;
  const ready = !!(s && d && size.w && size.h);
  const topPad = Math.max(TOP_INSET, insets ? insets.top : 0) + 8;

  let scene = null;
  let hud = null;
  if (ready) {
    const { W, H, PH, GH, u } = d;
    const tY = octoClamp(s.y / PH, 0, 1);
    const par = (k) => ({ transform: [{ translateY: (1 - tY) * k * u }] });
    const hillCount = Math.ceil(W / OCTO_HILL_TILE) + 2;
    const hillLayer = (pos, maxH, color, off) => {
      const n = Math.floor(pos / OCTO_HILL_TILE);
      const out = [];
      for (let k = 0; k < hillCount; k++) {
        const idx = n + k;
        out.push(
          <View key={idx} style={{ position: 'absolute', left: 0, top: PH - maxH, transform: [{ translateX: idx * OCTO_HILL_TILE - pos }] }}>
            <OctoHill idx={idx + off} maxH={maxH} color={color} />
          </View>
        );
      }
      return out;
    };
    const hillsF = hillLayer(s.hillF, 190, 'rgba(150,215,245,0.30)', 5000);
    const hillsA = hillLayer(s.hillA, 130, 'rgba(14,92,160,0.42)', 0);
    const hillsB = hillLayer(s.hillB, 86, 'rgba(4,48,108,0.55)', 1000);

    const kelpN = Math.floor(s.kelpX / OCTO_HILL_TILE);
    const kelp = [];
    for (let k = 0; k < hillCount; k++) {
      const idx = kelpN + k;
      kelp.push(
        <View key={idx} style={{ position: 'absolute', left: 0, top: PH - 170, transform: [{ translateX: idx * OCTO_HILL_TILE - s.kelpX }] }}>
          <OctoKelp idx={idx + 3000} w={OCTO_HILL_TILE} h={170} color="rgba(10,96,104,0.5)" sw={9} count={3} />
        </View>
      );
    }
    const fgN = Math.floor(s.fgX / OCTO_FG_TILE);
    const fgCount = Math.ceil(W / OCTO_FG_TILE) + 2;
    const fg = [];
    for (let k = 0; k < fgCount; k++) {
      const idx = fgN + k;
      fg.push(
        <View key={idx} style={{ position: 'absolute', left: 0, top: H - 104, transform: [{ translateX: idx * OCTO_FG_TILE - s.fgX }] }}>
          <OctoKelp idx={idx + 7000} w={OCTO_FG_TILE} h={104} color="rgba(3,38,46,0.93)" sw={16} count={idx % 2 === 0 ? 2 : 1} />
        </View>
      );
    }

    const fishEls = s.fish.map((f, i) => (
      <View
        key={i}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          opacity: f.o,
          transform: [{ translateX: f.x }, { translateY: f.y }, { scaleX: -f.dir }],
        }}
      >
        <OctoFish w={f.w} color={f.c} />
      </View>
    ));

    const tileN = Math.floor(s.groundX / OCTO_TILE);
    const tileCount = Math.ceil(W / OCTO_TILE) + 2;
    const tiles = [];
    for (let k = 0; k < tileCount; k++) {
      const idx = tileN + k;
      tiles.push(
        <View key={idx} style={{ position: 'absolute', left: 0, top: PH - 46, transform: [{ translateX: idx * OCTO_TILE - s.groundX }] }}>
          <OctoGroundTile idx={idx} gh={GH} />
        </View>
      );
    }

    const inset = (d.pipeW - d.bodyW) / 2;
    const pipes = s.pipes.map((p) => {
      const gapBot = p.top + d.gap;
      return (
        <View
          key={p.id}
          style={{ position: 'absolute', left: 0, top: 0, width: d.pipeW, height: PH, transform: [{ translateX: p.x }] }}
        >
          <OctoPipePart left={inset} top={-3} w={d.bodyW} h={p.top - d.capH + 3} cap={false} shade="bottom" />
          <OctoPipePart left={0} top={p.top - d.capH} w={d.pipeW} h={d.capH} cap />
          <OctoPipePart left={0} top={gapBot} w={d.pipeW} h={d.capH} cap />
          <OctoPipePart left={inset} top={gapBot + d.capH} w={d.bodyW} h={PH - gapBot - d.capH + 14} cap={false} shade="top" />
        </View>
      );
    });

    const amb = s.bubbles.map((b, i) => (
      <View
        key={i}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: b.r * 2,
          height: b.r * 2,
          borderRadius: b.r,
          borderWidth: 1.5,
          borderColor: 'rgba(255,255,255,0.75)',
          backgroundColor: 'rgba(255,255,255,0.14)',
          opacity: b.o,
          transform: [{ translateX: b.x + Math.sin(b.ph) * b.amp - b.r }, { translateY: b.y - b.r }],
        }}
      >
        {b.r >= 6 * u && (
          <View
            style={{
              position: 'absolute',
              left: b.r * 0.35,
              top: b.r * 0.3,
              width: b.r * 0.4,
              height: b.r * 0.4,
              borderRadius: b.r * 0.2,
              backgroundColor: 'rgba(255,255,255,0.85)',
            }}
          />
        )}
      </View>
    ));
    const bur = s.burst.map((b, i) => (
      <View
        key={`f${i}`}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: b.r * 2,
          height: b.r * 2,
          borderRadius: b.r,
          borderWidth: 1.5,
          borderColor: 'rgba(255,255,255,0.9)',
          backgroundColor: 'rgba(255,255,255,0.2)',
          opacity: octoClamp(b.life / b.max, 0, 1),
          transform: [{ translateX: b.x - b.r }, { translateY: b.y - b.r }],
        }}
      />
    ));

    scene = (
      <View style={octoStyles.fill} pointerEvents="none">
        <Animated.View
          style={[
            octoStyles.fill,
            { transform: [{ translateX: shake }, { translateY: shake.interpolate({ inputRange: [-20, 20], outputRange: [-9, 9] }) }] },
          ]}
        >
          <OctoBackdrop w={W} h={H} />
          <View style={[octoStyles.fill, par(6)]}>{hillsF}</View>
          {fishEls}
          <OctoFog w={W} ph={PH} />
          <View style={[octoStyles.fill, par(14)]}>{hillsA}</View>
          <View style={[octoStyles.fill, par(24)]}>{kelp}</View>
          <View style={[octoStyles.fill, par(36)]}>{hillsB}</View>
          {amb}
          {pipes}
          <View style={{ position: 'absolute', left: 0, top: PH, width: W, height: GH, backgroundColor: '#d8b673' }} />
          <View style={{ position: 'absolute', left: 0, top: PH + GH * 0.5, width: W, height: GH * 0.5 + 2, backgroundColor: 'rgba(96,62,18,0.26)' }} />
          <View style={{ position: 'absolute', left: 0, top: PH, width: W, height: 5, backgroundColor: '#efd596' }} />
          <View style={{ position: 'absolute', left: 0, top: PH + 5, width: W, height: 3, backgroundColor: 'rgba(120,84,30,0.45)' }} />
          {tiles}
          {bur}
          <View
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: d.size,
              height: d.lh,
              transform: [{ translateX: d.ox - d.size / 2 }, { translateY: s.y - d.lh / 2 }, { rotate: `${s.rot}deg` }],
            }}
          >
            <Image source={OCTO_SPRITE} style={{ width: d.size, height: d.lh }} resizeMode="contain" />
          </View>
          {fg}
        </Animated.View>
        <Animated.View style={[octoStyles.fill, { backgroundColor: '#fff', opacity: flash }]} />
      </View>
    );

    const medal = octoMedal(s.score);
    hud = (
      <>
        <Animated.View
          pointerEvents="none"
          style={[octoStyles.center, { top: topPad - 4, transform: [{ scale: pop }] }]}
        >
          <Text style={octoStyles.score}>{s.score}</Text>
        </Animated.View>
        {s.phase === 'ready' && (
          <>
            <View pointerEvents="none" style={[octoStyles.center, { top: PH * 0.24 }]}>
              <Text style={octoStyles.title}>Flappy Octo</Text>
              <Text style={octoStyles.subtitle}>DEEP DIVE</Text>
            </View>
            <View pointerEvents="none" style={[octoStyles.center, { top: PH * 0.45 + d.size + 26 }]}>
              <Animated.Text style={[octoStyles.hint, { opacity: hintAnim }]}>
                {T2('Koppints a kezdéshez', 'Tap to start')}
              </Animated.Text>
              {OCTO_BEST > 0 && (
                <Text style={octoStyles.bestTxt}>{T2('Legjobb', 'Best')}: {OCTO_BEST}</Text>
              )}
            </View>
          </>
        )}
        {s.panel && (
          <Animated.View
            pointerEvents="box-none"
            style={[
              octoStyles.fill,
              {
                alignItems: 'center',
                justifyContent: 'center',
                opacity: panelAnim,
                transform: [{ scale: panelAnim.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }],
              },
            ]}
          >
            <View style={octoStyles.card}>
              <Text style={octoStyles.cardTitle}>{T2('Vége a játéknak', 'Game over')}</Text>
              <View style={octoStyles.statRow}>
                <View style={octoStyles.statBox}>
                  <Text style={octoStyles.statLabel}>{T2('Pont', 'Score')}</Text>
                  <Text style={octoStyles.statVal}>{s.score}</Text>
                </View>
                <View style={octoStyles.statBox}>
                  <Text style={octoStyles.statLabel}>{T2('Legjobb', 'Best')}</Text>
                  <Text style={octoStyles.statVal}>{Math.max(OCTO_BEST, s.score)}</Text>
                </View>
              </View>
              {s.isNew && (
                <View style={octoStyles.badge}>
                  <Text style={octoStyles.badgeTxt}>{T2('ÚJ REKORD!', 'NEW BEST!')}</Text>
                </View>
              )}
              {!!medal && (
                <View style={{ marginTop: 10 }}>
                  <Ionicons name="medal" size={40} color={medal} />
                </View>
              )}
              <View style={octoStyles.btnRow}>
                <Btn style={octoStyles.btnMain} onPress={again} activeOpacity={0.85}>
                  <Text style={octoStyles.btnMainTxt}>{T2('Újra', 'Play again')}</Text>
                </Btn>
                <Btn style={octoStyles.btnSide} onPress={onClose} activeOpacity={0.85}>
                  <Text style={octoStyles.btnSideTxt}>{T2('Bezárás', 'Close')}</Text>
                </Btn>
              </View>
              <Btn
                style={[octoStyles.btnSide, { flex: 0, alignSelf: 'stretch', marginTop: 10, flexDirection: 'row', gap: 8 }]}
                onPress={openBoard}
                activeOpacity={0.85}
              >
                <Ionicons name="trophy" size={18} color="#ffd54a" />
                <Text style={octoStyles.btnSideTxt}>{T2('Ranglista', 'Leaderboard')}</Text>
              </Btn>
            </View>
          </Animated.View>
        )}
      </>
    );
  }

  return (
    <Modal visible animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View
        style={octoStyles.root}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          if (width !== size.w || height !== size.h) setSize({ w: width, h: height });
        }}
      >
        {scene}
        <Pressable style={octoStyles.fill} onPressIn={onTap} />
        {hud}
        {board && (
          <Pressable
            style={[octoStyles.fill, { backgroundColor: 'rgba(2,20,50,0.66)', alignItems: 'center', justifyContent: 'center' }]}
            onPress={() => setBoard(false)}
          >
            <Pressable style={[octoStyles.card, { width: 320, paddingHorizontal: 12 }]} onPress={() => {}}>
              <Ionicons name="trophy" size={34} color="#ffd54a" />
              <Text style={[octoStyles.cardTitle, { marginBottom: 2, marginTop: 4 }]}>{T2('Ranglista', 'Leaderboard')}</Text>
              <Text style={[octoStyles.boardDate, { marginBottom: 10 }]}>
                {`Flappy Octo: Deep Dive · ${boardOnline === true ? T2('Online', 'Online') : boardOnline === false ? T2('Nem elérhető', 'Unavailable') : T2('Betöltés…', 'Loading…')}`}
              </Text>
              <ScrollView style={{ alignSelf: 'stretch', maxHeight: Math.max(120, size.h * 0.46) }} showsVerticalScrollIndicator={false}>
                {rows.length === 0 && (
                  <Text style={[octoStyles.boardDate, { textAlign: 'center', paddingVertical: 24, fontSize: 14 }]}>
                    {boardOnline === false
                      ? T2('A ranglista most nem érhető el.', 'The leaderboard is unavailable right now.')
                      : boardOnline === null
                      ? ''
                      : T2('Még nincs eredmény. Játssz egyet!', 'No scores yet. Play a round!')}
                  </Text>
                )}
                {rows.map((r, i) => {
                  const col = i === 0 ? '#ffd54a' : i === 1 ? '#d3dbe0' : i === 2 ? '#d98c4a' : 'rgba(255,255,255,0.14)';
                  const dt = new Date(r.ts);
                  const mine = r.name === nameRef.current;
                  return (
                    <View key={r.id} style={[octoStyles.boardRow, mine && { backgroundColor: 'rgba(74,222,128,0.2)' }]}>
                      <View style={[octoStyles.rank, { backgroundColor: col }]}>
                        <Text style={[octoStyles.rankTxt, { color: i < 3 ? '#2a1d00' : '#fff' }]}>{i + 1}</Text>
                      </View>
                      <Text style={octoStyles.boardName} numberOfLines={1}>{r.name}</Text>
                      <Text style={octoStyles.boardDate}>{`${dt.getMonth() + 1}.${dt.getDate()}.`}</Text>
                      <Text style={octoStyles.boardScore}>{r.score}</Text>
                    </View>
                  );
                })}
              </ScrollView>
              <Btn style={[octoStyles.btnSide, { flex: 0, alignSelf: 'stretch', marginTop: 14 }]} onPress={() => setBoard(false)} activeOpacity={0.85}>
                <Text style={octoStyles.btnSideTxt}>{T2('Bezárás', 'Close')}</Text>
              </Btn>
            </Pressable>
          </Pressable>
        )}
        {!board && (
          <View style={{ position: 'absolute', left: 14, top: topPad }}>
            <Btn style={styles.roundBtn} onPress={onClose} activeOpacity={0.8}>
              <Ionicons name="close" size={22} color="#fff" />
            </Btn>
          </View>
        )}
        {!board && ready && s.phase === 'ready' && (
          <View style={{ position: 'absolute', right: 14, top: topPad }}>
            <Btn style={styles.roundBtn} onPress={openBoard} activeOpacity={0.8}>
              <Ionicons name="trophy" size={20} color="#ffd54a" />
            </Btn>
          </View>
        )}
      </View>
    </Modal>
  );
}

function AboutScreen({ visible, onClose, token, starredSet, onToggleStar, onOpenRepo }) {
  useLang();
  const ver = appVersion();
  const [repo, setRepo] = useState(OCTOGIT_REPO);
  const [delta, setDelta] = useState(0);
  const [gameOpen, setGameOpen] = useState(false);
  const verTaps = useRef({ n: 0, t: 0 });
  const onVerTap = () => {
    const now = Date.now();
    const k = verTaps.current;
    k.n = now - k.t > 900 ? 1 : k.n + 1;
    k.t = now;
    if (k.n >= 7) {
      k.n = 0;
      setGameOpen(true);
    }
  };

  useEffect(() => {
    if (!visible) return undefined;
    let dead = false;
    (async () => {
      try {
        const res = await fetch(`${GH_API}/repos/akosdevhu/OctoGit`, {
          headers: {
            Accept: 'application/vnd.github+json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });
        if (!res.ok) return;
        const d = await res.json();
        if (!dead && d && d.owner) {
          setRepo({ ...repoToFeed(d), topics: [] });
          setDelta(0);
        }
      } catch (e) {
      }
    })();
    return () => {
      dead = true;
    };
  }, [visible, token]);

  const full = `${repo.owner}/${repo.name}`;
  const starred = !!(starredSet && starredSet.has(full));
  const toggle = (item) => {
    if (!onToggleStar) return;
    onToggleStar(item);
    setDelta((d) => d + (starred ? -1 : 1));
  };

  return (
    <SetShell visible={visible} title={tr('Névjegy')} onClose={onClose} grow>
      <View style={{ alignItems: 'center', marginTop: 8, marginBottom: 26 }}>
        <Image source={OCTOGIT_LOGO} style={{ width: 84, height: 84 }} resizeMode="contain" />
        <Text style={styles.profileName}>Octogit</Text>
        <Text style={[styles.profileLogin, { textAlign: 'center', paddingHorizontal: 32 }]}>
          {T2('Saját GitHub-kliens telefonra.', 'A GitHub client for your phone.')}
        </Text>
      </View>
      <View style={{ flex: 1 }} />
      <View style={{ paddingHorizontal: 16 }}>
        <FeedCard
          item={repo}
          starred={starred}
          delta={delta}
          onToggleStar={toggle}
          onPress={(it) => {
            if (onOpenRepo) onOpenRepo(it);
            else openExternal(it.url).catch(() => {});
          }}
          token={token}
        />
      </View>
      <SetGroup>
        <Btn style={styles.setRow} activeOpacity={0.6} onPress={() => openExternal(OCTOGIT_DISCORD_URL).catch(() => {})}>
          <Text style={[styles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{T2('Discord-közösség', 'Discord community')}</Text>
          <Ionicons name="open-outline" size={18} color={C.muted} />
        </Btn>
      </SetGroup>
      <SetGroup>
        <Btn style={styles.setRow} activeOpacity={1} onPress={onVerTap}>
          <Text style={[styles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{T2('Verzió', 'Version')}</Text>
          <Text style={{ color: C.muted, fontSize: 15 }}>{ver || '–'}</Text>
        </Btn>
      </SetGroup>
      <OctoGame visible={gameOpen} onClose={() => setGameOpen(false)} token={token} />
    </SetShell>
  );
}

function NewRepoModal({ visible, onClose, onCreate }) {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [isPrivate, setIsPrivate] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (visible) {
      setName('');
      setDesc('');
      setIsPrivate(true);
      setBusy(false);
      setError('');
    }
  }, [visible]);

  const submit = async () => {
    const clean = name.trim().replace(/\s+/g, '-');
    if (!clean) {
      setError('Adj nevet a repónak.');
      return;
    }
    setBusy(true);
    setError('');
    const res = await onCreate({ name: clean, description: desc.trim(), isPrivate });
    setBusy(false);
    if (!res.ok) setError(res.error);
  };

  if (!visible) return null;
  return (
    <SetShell
      title={tr('Új repó')}
      onClose={onClose}
      right={
        <Btn style={[styles.setTopBtn, { minWidth: 92, alignItems: 'flex-end' }]} onPress={submit} activeOpacity={0.6} disabled={busy}>
          {busy ? (
            <ActivityIndicator size="small" color={C.soft} />
          ) : (
            <Text style={[styles.setTopText, { fontWeight: '700' }]}>{tr('Létrehozás')}</Text>
          )}
        </Btn>
      }
    >
      <SetGroup>
        <SetField
          label={T2('Név', 'Name')}
          value={name}
          onChangeText={(t) => {
            setName(t);
            setError('');
          }}
          placeholder={tr('Repó neve')}
          autoCapitalize="none"
          editable={!busy}
        />
        <SetField
          label={T2('Leírás', 'Description')}
          value={desc}
          onChangeText={setDesc}
          placeholder={tr('Leírás (nem kötelező)')}
          editable={!busy}
        />
        <View style={styles.setRow}>
          <Text style={[styles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{tr('Privát repó')}</Text>
          <FluidSwitch
            value={isPrivate}
            onValueChange={setIsPrivate}
            trackColor={{ false: C.grayHi, true: '#4ade80' }}
            thumbColor={C.text}
          />
        </View>
      </SetGroup>
      {!!error && <Text style={[styles.formError, { paddingHorizontal: 30, marginTop: -12, marginBottom: 16 }]}>{tr(error)}</Text>}
    </SetShell>
  );
}

const TOPIC_MAX = 20;
const normTopics = (raw) =>
  String(raw || '')
    .split(/[\s,]+/)
    .map((x) => x.replace(/^#/, '').toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/^-+/, '').slice(0, 50))
    .filter(Boolean);
const mergeTopics = (list, raw) => {
  const next = [...list];
  normTopics(raw).forEach((t) => {
    if (!next.includes(t)) next.push(t);
  });
  return next;
};

function RepoSettingsScreen({ repo, token, onClose, onSaved, onDeleted }) {
  useLang();
  const base = `/repos/${repo.owner}/${repo.name}`;
  const [loading, setLoading] = useState(!!token);
  const [loadErr, setLoadErr] = useState('');
  const [canAdmin, setCanAdmin] = useState(true);
  const orig = useRef({
    name: repo.name, description: repo.desc || '', homepage: '', topics: [], isPrivate: !!repo.isPrivate,
    issues: true, wiki: true, projects: true, archived: false,
  });
  const [name, setName] = useState(repo.name);
  const [desc, setDesc] = useState(repo.desc || '');
  const [homepage, setHomepage] = useState('');
  const [topicList, setTopicList] = useState([]);
  const [topicInput, setTopicInput] = useState('');
  const curRef = useRef(repo.name);
  const [isPrivate, setIsPrivate] = useState(!!repo.isPrivate);
  const [issues, setIssues] = useState(true);
  const [wiki, setWiki] = useState(true);
  const [projects, setProjects] = useState(true);
  const [archived, setArchived] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState('');

  useEffect(() => {
    if (!token) return undefined;
    let alive = true;
    ghGet(base, token)
      .then((d) => {
        if (!alive || !d) return;
        const o = {
          name: d.name || repo.name,
          description: d.description || '',
          homepage: d.homepage || '',
          topics: Array.isArray(d.topics) ? d.topics : [],
          isPrivate: !!d.private,
          issues: d.has_issues !== false,
          wiki: d.has_wiki !== false,
          projects: d.has_projects !== false,
          archived: !!d.archived,
        };
        orig.current = o;
        setName(o.name);
        setDesc(o.description);
        setHomepage(o.homepage);
        setTopicList(o.topics);
        setIsPrivate(o.isPrivate);
        setIssues(o.issues);
        setWiki(o.wiki);
        setProjects(o.projects);
        setArchived(o.archived);
        setCanAdmin(!d.permissions || !!d.permissions.admin);
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setLoadErr(T2('Nem sikerült betölteni a repó adatait.', 'Could not load the repo details.'));
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [base, token, repo.name]);

  const errText = (e, fallback) => {
    if (e && e.status === 422) return T2('Ilyen nevű repód már van, vagy érvénytelen az adat.', 'A repo with that name already exists, or a value is invalid.');
    if (e && (e.status === 403 || e.status === 404)) return T2('Ehhez nincs jogosultságod, vagy a repó archivált.', 'You do not have permission for this, or the repo is archived.');
    return fallback;
  };
  const topicErr = (e) =>
    e && e.status === 422
      ? T2('Érvénytelen téma: csak kisbetű, szám és kötőjel lehet, legfeljebb 50 karakter.', 'Invalid topic: only lowercase letters, numbers and hyphens, up to 50 characters.')
      : errText(e, T2('A témákat nem sikerült frissíteni.', 'Could not update the topics.'));

  const commitTopics = (raw) => {
    const next = mergeTopics(topicList, raw);
    setTopicInput('');
    if (next.length > TOPIC_MAX) {
      setError(T2('Egy repóhoz legfeljebb 20 téma adható.', 'A repo can have at most 20 topics.'));
      return;
    }
    setError('');
    setTopicList(next);
  };
  const onTopicInput = (t) => {
    if (/[\s,]$/.test(t)) commitTopics(t);
    else setTopicInput(t);
  };
  const removeTopic = (t) => setTopicList((cur) => cur.filter((x) => x !== t));

  const baseNow = () => `/repos/${repo.owner}/${curRef.current}`;
  const doSave = async () => {
    const o = orig.current;
    const clean = name.trim().replace(/\s+/g, '-');
    const names = mergeTopics(topicList, topicInput);
    if (names.length > TOPIC_MAX) {
      setError(T2('Egy repóhoz legfeljebb 20 téma adható.', 'A repo can have at most 20 topics.'));
      return;
    }
    const body = {};
    if (clean !== o.name) body.name = clean;
    if (desc.trim() !== o.description) body.description = desc.trim();
    if (homepage.trim() !== o.homepage) body.homepage = homepage.trim();
    if (isPrivate !== o.isPrivate) body.private = isPrivate;
    if (issues !== o.issues) body.has_issues = issues;
    if (wiki !== o.wiki) body.has_wiki = wiki;
    if (projects !== o.projects) body.has_projects = projects;
    if (archived !== o.archived) body.archived = archived;
    const topicsChanged = names.join(' ') !== o.topics.join(' ');
    setBusy(true);
    setError('');
    let patched = false;
    try {
      const oldRef = { owner: repo.owner, name: curRef.current };
      if (!token) {
        onSaved(oldRef, { name: clean, desc: desc.trim(), isPrivate, url: `https://github.com/${repo.owner}/${clean}` });
      } else {
        if (Object.keys(body).length) {
          const d = await ghSend('PATCH', baseNow(), token, body);
          patched = true;
          const saved = {
            name: (d && d.name) || clean,
            desc: d ? d.description || '' : desc.trim(),
            isPrivate: d ? !!d.private : isPrivate,
            url: (d && d.html_url) || `https://github.com/${repo.owner}/${clean}`,
          };
          curRef.current = saved.name;
          orig.current = { ...o, name: saved.name, description: desc.trim(), homepage: homepage.trim(), isPrivate, issues, wiki, projects, archived };
          onSaved(oldRef, saved);
        }
        if (topicsChanged) {
          const t = await ghSend('PUT', `${baseNow()}/topics`, token, { names });
          const got = t && Array.isArray(t.names) ? t.names : names;
          orig.current = { ...orig.current, topics: got };
          setTopicList(got);
        }
      }
      onClose();
    } catch (e) {
      const msg = patched ? topicErr(e) : errText(e, T2('Nem sikerült menteni.', 'Could not save.'));
      setError(patched ? `${T2('A beállítások mentve, de: ', 'Settings saved, but: ')}${msg}` : msg);
      setBusy(false);
    }
  };

  const save = () => {
    if (busy || loading) return;
    if (!name.trim()) {
      setError(T2('Adj nevet a repónak.', 'Give the repo a name.'));
      return;
    }
    if (orig.current.isPrivate && !isPrivate) {
      appAlert(
        T2('Publikussá teszed?', 'Make it public?'),
        T2('A repó tartalma bárki számára látható lesz.', 'Anyone will be able to see the repo contents.'),
        [
          { text: tr('Mégse'), style: 'cancel' },
          { text: T2('Publikussá tesz', 'Make public'), style: 'destructive', onPress: doSave },
        ]
      );
      return;
    }
    doSave();
  };

  const doDelete = async () => {
    if (confirm.trim() !== curRef.current || busy) return;
    setBusy(true);
    setError('');
    try {
      if (token) await ghDelete(baseNow(), token);
      onDeleted({ owner: repo.owner, name: curRef.current });
      onClose();
    } catch (e) {
      setError(
        e && (e.status === 403 || e.status === 404)
          ? T2('A repót nem lehet törölni: a tokenednek nincs törlési jogosultsága (delete_repo). Töröld a GitHubon, vagy jelentkezz be újra.', 'The repo could not be deleted: your token lacks the delete_repo permission. Delete it on GitHub, or sign in again.')
          : T2('Nem sikerült törölni a repót.', 'Could not delete the repo.')
      );
      setBusy(false);
    }
  };

  const off = busy || loading || !canAdmin;
  const swRow = (label, value, onChange) => (
    <View style={styles.setRow}>
      <Text style={[styles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{label}</Text>
      <FluidSwitch value={value} onValueChange={onChange} disabled={off} />
    </View>
  );

  return (
    <SetShell
      title={T2('Repó beállításai', 'Repo settings')}
      onClose={onClose}
      right={
        <View style={[styles.setTopBtn, { minWidth: 92, alignItems: 'flex-end' }]}>
          <Btn style={[styles.saveBtn, off && { opacity: 0.4 }]} onPress={save} activeOpacity={0.8} disabled={off}>
            {busy ? (
              <ActivityIndicator size="small" color={NAV_GREEN} />
            ) : (
              <Text style={styles.saveBtnText}>{T2('Mentés', 'Save')}</Text>
            )}
          </Btn>
        </View>
      }
    >
      <View style={styles.setGroupWrap}>
        <View style={[styles.setGroup, { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }]}>
          <View style={styles.cardIcon}>
            <Ionicons
              name={isPrivate ? 'lock-closed-outline' : 'book-outline'}
              size={20}
              color={ic(isPrivate ? 'lock-closed-outline' : 'book-outline')}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardOwner} numberOfLines={1}>{repo.owner}</Text>
            <Text style={{ color: C.text, fontSize: 20, fontWeight: '800', marginTop: 2 }} numberOfLines={1}>{curRef.current}</Text>
          </View>
        </View>
      </View>
      {loading && <ActivityIndicator style={{ marginVertical: 16 }} color={C.soft} />}
      {!!loadErr && <Text style={[styles.formError, { paddingHorizontal: 30, marginBottom: 12 }]}>{loadErr}</Text>}
      {!loading && !canAdmin && (
        <Text style={[styles.setFooter, { marginHorizontal: 30, marginBottom: 12 }]}>
          {T2('Ehhez a repóhoz nincs adminisztrátori jogosultságod, ezért nem módosíthatod.', 'You do not have admin access to this repo, so you cannot change it.')}
        </Text>
      )}
      <SetGroup title={T2('Általános', 'General')}>
        <SetField label={T2('Név', 'Name')} value={name} onChangeText={(t) => { setName(t); setError(''); }} placeholder={tr('Repó neve')} autoCapitalize="none" editable={!off} />
        <SetField label={T2('Leírás', 'Description')} value={desc} onChangeText={setDesc} placeholder={T2('Rövid leírás', 'Short description')} multiline editable={!off} />
        <SetField label={T2('Weboldal', 'Website')} value={homepage} onChangeText={setHomepage} placeholder="https://" keyboardType="url" autoCapitalize="none" editable={!off} />
      </SetGroup>
      <SetGroup
        title={T2('Témák', 'Topics')}
        footer={T2('A témák a github.com-on is megjelennek a repó oldalán. Kisbetű, szám és kötőjel lehet, legfeljebb 20 téma.', 'Topics also show on the repo page on github.com. Lowercase letters, numbers and hyphens, up to 20 topics.')}
      >
        <View style={{ padding: 14, gap: 10 }}>
          {topicList.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {topicList.map((t) => (
                <Btn key={t} style={styles.topicPill} onPress={() => removeTopic(t)} disabled={off} activeOpacity={0.7}>
                  <Text style={styles.topicPillText} numberOfLines={1}>{t}</Text>
                  <Ionicons name="close" size={13} color="#79b8ff" />
                </Btn>
              ))}
            </View>
          )}
          <View style={styles.rowCenter}>
            <TextInput
              style={[styles.setInput, { flex: 1 }]}
              value={topicInput}
              onChangeText={onTopicInput}
              onSubmitEditing={() => commitTopics(topicInput)}
              placeholder={T2('Új téma, pl. react-native', 'New topic, e.g. react-native')}
              placeholderTextColor={C.dim}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="done"
              blurOnSubmit={false}
              editable={!off}
              selectionColor={C.soft}
            />
            <Btn
              style={[styles.topicAddBtn, (off || !topicInput.trim()) && { opacity: 0.4 }]}
              onPress={() => commitTopics(topicInput)}
              disabled={off || !topicInput.trim()}
              activeOpacity={0.8}
            >
              <Ionicons name="add" size={17} color={ic('add')} />
              <Text style={styles.linkBtnText}>{T2('Hozzáad', 'Add')}</Text>
            </Btn>
          </View>
        </View>
      </SetGroup>
      <SetGroup
        title={T2('Láthatóság', 'Visibility')}
        footer={T2('Az archivált repó csak olvasható: nem lehet bele push-olni, és nem lehet issue-t nyitni.', 'An archived repo is read-only: you cannot push to it or open issues.')}
      >
        {swRow(tr('Privát repó'), isPrivate, setIsPrivate)}
        {swRow(T2('Archivált', 'Archived'), archived, setArchived)}
      </SetGroup>
      <SetGroup title={T2('Funkciók', 'Features')}>
        {swRow('Issues', issues, setIssues)}
        {swRow('Wiki', wiki, setWiki)}
        {swRow('Projects', projects, setProjects)}
      </SetGroup>
      {!!error && <Text style={[styles.formError, { paddingHorizontal: 30, marginTop: -4, marginBottom: 16 }]}>{error}</Text>}
      <SetGroup
        title={T2('Veszélyzóna', 'Danger zone')}
        footer={T2('A törlés végleges: a repó, a kódja, az issue-k és a pull requestek is elvesznek. A megerősítéshez írd be a repó nevét.', 'Deleting is permanent: the repo, its code, issues and pull requests are lost. Type the repo name to confirm.')}
      >
        <SetField label={T2('Megerősítés', 'Confirm')} value={confirm} onChangeText={setConfirm} placeholder={curRef.current} autoCapitalize="none" editable={!off} />
        <Btn
          style={[styles.setRow, { justifyContent: 'center', opacity: confirm.trim() === curRef.current && !off ? 1 : 0.4 }]}
          onPress={doDelete}
          activeOpacity={0.6}
          disabled={confirm.trim() !== curRef.current || off}
        >
          <Ionicons name="trash-outline" size={18} color="#ff6b6b" />
          <Text style={{ color: '#ff6b6b', fontSize: 15, fontWeight: '700' }}>{T2('Repó törlése', 'Delete repo')}</Text>
        </Btn>
      </SetGroup>
    </SetShell>
  );
}

const BOARD_OWNER = 'akosdevhu';
const BOARD_REPO = 'OctoGit';
const BOARD_FILE = 'board.json';
const BOARD_BRANCH = 'board';
const BOARD_REPO_PATH = `/repos/${BOARD_OWNER}/${BOARD_REPO}`;
const BOARD_PATH = `${BOARD_REPO_PATH}/contents/${BOARD_FILE}?ref=${BOARD_BRANCH}`;
const BOARD_PUT = `${BOARD_REPO_PATH}/contents/${BOARD_FILE}`;

const BOARD_SEEN_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_board_seen.json` : null;
async function loadBoardSeen() {
  if (!BOARD_SEEN_FILE) return 0;
  try {
    const info = await FS.getInfoAsync(BOARD_SEEN_FILE);
    if (!info.exists) return 0;
    const v = JSON.parse(await FS.readAsStringAsync(BOARD_SEEN_FILE));
    return typeof v === 'number' && isFinite(v) ? v : 0;
  } catch (e) {
    return 0;
  }
}
function saveBoardSeen(ts) {
  if (!BOARD_SEEN_FILE) return;
  FS.writeAsStringAsync(BOARD_SEEN_FILE, JSON.stringify(Number(ts) || 0)).catch(() => {});
}
function boardNewestTs(list) {
  let m = 0;
  (list || []).forEach((p) => {
    if (!p || !p.title) return;
    const t = Date.parse(p.date);
    if (isFinite(t) && t > m) m = t;
  });
  return m;
}
async function fetchBoardNewest(token) {
  try {
    const raw = await ghGet(BOARD_PATH, token, true);
    const j = JSON.parse(String(raw || '[]'));
    return boardNewestTs(Array.isArray(j) ? j : []);
  } catch (e) {
    if (e && e.status === 404) return 0;
    return null;
  }
}

let DEV_BOARD = [
  { id: 'dev-1', title: 'Üdv az üzenőfalon!', body: 'Ez egy **teszt** bejegyzés a fejlesztői módból.', date: new Date().toISOString() },
];

let DEV_REACTS = {};

async function boardHeadSha(token) {
  const r = await ghGet(`${BOARD_REPO_PATH}/git/ref/heads/${BOARD_BRANCH}`, token);
  return r && r.object && r.object.sha;
}
async function boardMakeAnchor(token, post, sha) {
  const h = sha || (await boardHeadSha(token));
  if (!h) throw new Error('nosha');
  const c = await ghSend('POST', `${BOARD_REPO_PATH}/commits/${h}/comments`, token, { body: String(post.title || 'Bejegyzés') });
  return { commit: h, comment: c.id };
}
const boardRxBase = (p) => `${BOARD_REPO_PATH}/comments/${p.rx.comment}`;

function BoardReactions({ list, canReact, me, onToggle }) {
  const [pick, setPick] = useState(false);
  const counts = {};
  const mine = {};
  (list || []).forEach((r) => {
    counts[r.content] = (counts[r.content] || 0) + 1;
    if (me && r.login === me) mine[r.content] = true;
  });
  const shown = REACTIONS.filter((r) => counts[r.k] > 0);
  if (!shown.length && !canReact) return null;
  return (
    <View style={[styles.rxWrap, { marginTop: 12, paddingHorizontal: 0, paddingBottom: 0 }]}>
      {shown.map((r) => (
        <Btn key={r.k} style={[styles.rxPill, mine[r.k] && styles.rxPillOn]} onPress={canReact ? () => onToggle(r.k) : undefined}>
          <Text style={styles.rxEmoji}>{r.e}</Text>
          <Text style={styles.rxCount}>{counts[r.k]}</Text>
        </Btn>
      ))}
      {canReact && (
        <Btn style={styles.rxAdd} onPress={() => setPick((v) => !v)}>
          <Ionicons name="happy-outline" size={17} color={C.muted} />
        </Btn>
      )}
      {canReact &&
        pick &&
        REACTIONS.map((r) => (
          <Btn
            key={`p${r.k}`}
            style={styles.rxPick}
            onPress={() => {
              setPick(false);
              onToggle(r.k);
            }}
          >
            <Text style={styles.rxEmoji}>{r.e}</Text>
          </Btn>
        ))}
    </View>
  );
}

function BoardScreen({ visible, onClose, token, user, onSeen }) {
  useLang();
  const devMode = __DEV__ && !token;
  const isOwner = devMode || (!!user && String(user.login || '').toLowerCase() === BOARD_OWNER);
  const [posts, setPosts] = useState(null);
  const [error, setError] = useState('');
  const [composing, setComposing] = useState(false);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [formErr, setFormErr] = useState('');
  const [editId, setEditId] = useState(null);
  const editRef = useRef(null);
  const [reacts, setReacts] = useState({});
  const reactSeq = useRef(0);
  const ensuring = useRef(false);
  const pending = useRef(new Set());
  const alive = useRef(true);
  const me = devMode ? 'dev' : (user && user.login) || '';
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const ctx = useMemo(
    () => ({
      owner: BOARD_OWNER,
      name: BOARD_REPO,
      token,
      dir: '',
      onLink: (href) => {
        const h = String(href || '').trim();
        if (h && !h.startsWith('#')) openExternal(h).catch(() => {});
      },
    }),
    [token]
  );

  const loadReacts = useCallback(
    async (list) => {
      const id = ++reactSeq.current;
      const targets = list.filter((p) => p && p.rx && p.rx.commit && p.rx.comment).slice(0, 30);
      await runPool(targets, 4, async (p) => {
        try {
          const rs = await ghGetAll(`${boardRxBase(p)}/reactions`, token, 2);
          if (!alive.current || reactSeq.current !== id) return;
          const arr = rs.filter((r) => r && r.content).map((r) => ({ id: r.id, content: r.content, login: r.user && r.user.login }));
          setReacts((prev) => ({ ...prev, [p.id]: arr }));
        } catch (e) {}
      });
    },
    [token]
  );

  const load = useCallback(async () => {
    setError('');
    if (devMode) {
      setPosts(DEV_BOARD);
      setReacts(DEV_REACTS);
      return;
    }
    try {
      let list = [];
      try {
        const raw = await ghGet(BOARD_PATH, token, true);
        const j = JSON.parse(String(raw || '[]'));
        list = Array.isArray(j) ? j : [];
      } catch (e) {
        if (!(e && e.status === 404)) throw e;
      }
      const okList = list.filter((p) => p && p.title);
      setPosts(okList);
      loadReacts(okList);
    } catch (e) {
      setPosts((cur) => cur || []);
      setError(e && e.status === 403 ? 'Túl sok lekérés, próbáld újra később.' : 'Nem sikerült betölteni az üzenőfalat.');
    }
  }, [token, devMode, loadReacts]);

  const saveWith = async (change, message) => {
    if (devMode) {
      DEV_BOARD = change(DEV_BOARD);
      return DEV_BOARD;
    }
    let sha;
    let cur = [];
    let missing = false;
    try {
      const j = await ghGet(BOARD_PATH, token);
      sha = j.sha;
      const arr = JSON.parse(fromBase64(String(j.content || '').replace(/\s/g, '')) || '[]');
      cur = Array.isArray(arr) ? arr : [];
    } catch (e) {
      if (!(e && e.status === 404)) throw e;
      missing = true;
    }
    const next = change(cur);
    const text = JSON.stringify(next, null, 2) + '\n';
    if (missing) {
      try {
        const tree = await ghSend('POST', `${BOARD_REPO_PATH}/git/trees`, token, {
          tree: [{ path: BOARD_FILE, mode: '100644', type: 'blob', content: text }],
        });
        const commit = await ghSend('POST', `${BOARD_REPO_PATH}/git/commits`, token, { message, tree: tree.sha, parents: [] });
        await ghSend('POST', `${BOARD_REPO_PATH}/git/refs`, token, { ref: `refs/heads/${BOARD_BRANCH}`, sha: commit.sha });
        return next;
      } catch (e) {
        if (!(e && e.status === 422)) throw e;
      }
    }
    const body = { message, content: toBase64(text), branch: BOARD_BRANCH };
    if (sha) body.sha = sha;
    await ghSend('PUT', BOARD_PUT, token, body);
    return next;
  };

  useEffect(() => {
    if (!visible) return;
    setComposing(false);
    setFormErr('');
    if (editRef.current) {
      editRef.current = null;
      setEditId(null);
      setTitle('');
      setText('');
    }
    load();
  }, [visible, load]);

  useEffect(() => {
    if (!visible || !posts || devMode || !onSeen) return;
    onSeen(boardNewestTs(posts));
  }, [visible, posts, devMode, onSeen]);

  useEffect(() => {
    if (!visible || !isOwner || devMode || !token || !posts || ensuring.current) return;
    const missing = posts.filter((p) => p && p.id && !(p.rx && p.rx.commit));
    if (!missing.length) return;
    ensuring.current = true;
    (async () => {
      try {
        const sha = await boardHeadSha(token);
        const map = {};
        for (const p of missing) map[p.id] = await boardMakeAnchor(token, p, sha);
        const next = await saveWith((cur) => cur.map((x) => (map[x.id] && !(x.rx && x.rx.commit) ? { ...x, rx: map[x.id] } : x)), 'Üzenőfal: reakciók');
        if (alive.current) setPosts(next.filter((p) => p && p.title));
        missing.forEach((p) => {
          if (p.rx && p.rx.issue && p.rx.comment) {
            ghDelete(`${BOARD_REPO_PATH}/issues/comments/${p.rx.comment}`, token).catch(() => {});
          }
        });
      } catch (e) {}
      ensuring.current = false;
    })();
  }, [visible, posts]); // eslint-disable-line react-hooks/exhaustive-deps

  const reactFail = (e) => {
    const st = e && e.status ? ` (${e.status})` : '';
    appAlert(
      T2('Nem sikerült a reakció', 'Could not react'),
      `${T2('Próbáld újra később.', 'Please try again later.')}${st}`
    );
  };

  const toggleReact = async (p, k) => {
    const key = `${p.id}|${k}`;
    if (pending.current.has(key)) return;
    pending.current.add(key);
    const cur = reacts[p.id] || [];
    const mineR = cur.find((r) => r.content === k && r.login === me);
    const setList = (fn) =>
      setReacts((prev) => {
        const nx = { ...prev, [p.id]: fn(prev[p.id] || []) };
        if (devMode) DEV_REACTS = nx;
        return nx;
      });
    try {
      if (mineR) {
        setList((l) => l.filter((r) => r !== mineR));
        if (!devMode) {
          try {
            await ghDelete(`${boardRxBase(p)}/reactions/${mineR.id}`, token);
          } catch (e) {
            setList((l) => l.concat(mineR));
            reactFail(e);
          }
        }
      } else {
        const tmp = { id: `tmp${Date.now()}`, content: k, login: me };
        setList((l) => l.concat(tmp));
        if (!devMode) {
          try {
            const res = await ghSend('POST', `${boardRxBase(p)}/reactions`, token, { content: k });
            setList((l) => l.map((r) => (r === tmp ? { ...tmp, id: res.id } : r)));
          } catch (e) {
            setList((l) => l.filter((r) => r !== tmp));
            reactFail(e);
          }
        }
      }
    } finally {
      pending.current.delete(key);
    }
  };

  const closeCompose = () => {
    if (editRef.current) {
      editRef.current = null;
      setEditId(null);
      setTitle('');
      setText('');
    }
    setComposing(false);
    setFormErr('');
  };
  const toggleCompose = () => {
    if (composing) closeCompose();
    else setComposing(true);
  };
  const startEdit = (p) => {
    if (!isOwner) return;
    editRef.current = p.id;
    setEditId(p.id);
    setTitle(String(p.title || ''));
    setText(String(p.body || ''));
    setFormErr('');
    setComposing(true);
  };

  const publish = async () => {
    if (!isOwner) return;
    const t = title.trim();
    if (!t) {
      setFormErr('Adj címet a bejegyzésnek.');
      return;
    }
    setBusy(true);
    setFormErr('');
    if (editRef.current) {
      const id = editRef.current;
      try {
        const next = await saveWith(
          (cur) => {
            if (!cur.some((x) => x && x.id === id)) {
              const g = new Error('gone');
              g.gone = true;
              throw g;
            }
            return cur.map((x) => (x && x.id === id ? { ...x, title: t, body: text.trim(), edited: new Date().toISOString() } : x));
          },
          `Üzenőfal szerkesztés: ${t}`
        );
        setPosts(next);
        editRef.current = null;
        setEditId(null);
        setTitle('');
        setText('');
        setComposing(false);
      } catch (e) {
        setFormErr(
          e && e.gone
            ? 'Ez a bejegyzés már nem létezik.'
            : e && (e.status === 404 || e.status === 403)
            ? 'Nincs jogosultságod ide írni.'
            : 'Nem sikerült menteni.'
        );
      }
      setBusy(false);
      return;
    }
    try {
      const post = { id: String(Date.now()), title: t, body: text.trim(), date: new Date().toISOString() };
      if (!devMode) {
        try {
          post.rx = await boardMakeAnchor(token, post);
        } catch (e) {}
      }
      const next = await saveWith((cur) => [post, ...cur], `Üzenőfal: ${t}`);
      setPosts(next);
      setTitle('');
      setText('');
      setComposing(false);
    } catch (e) {
      setFormErr(e && (e.status === 404 || e.status === 403) ? 'Nincs jogosultságod ide írni.' : 'Nem sikerült közzétenni.');
    }
    setBusy(false);
  };

  const remove = (p) => {
    appAlert(T2('Bejegyzés törlése', 'Delete post'), p.title, [
      { text: T2('Mégse', 'Cancel'), style: 'cancel' },
      {
        text: T2('Törlés', 'Delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            const next = await saveWith((cur) => cur.filter((x) => x.id !== p.id), `Üzenőfal törlés: ${p.title}`);
            setPosts(next);
            if (!devMode && p.rx && p.rx.comment) ghDelete(p.rx.commit ? boardRxBase(p) : `${BOARD_REPO_PATH}/issues/comments/${p.rx.comment}`, token).catch(() => {});
          } catch (e) {
            appAlert(T2('Nem sikerült törölni.', 'Could not delete.'));
          }
        },
      },
    ]);
  };

  return (
    <SetShell
      visible={visible}
      title={tr('Üzenőfal')}
      onClose={onClose}
      onRefresh={load}
      right={
        isOwner ? (
          <View style={[styles.setTopBtn, { minWidth: 92, alignItems: 'flex-end' }]}>
            <Btn style={styles.roundBtn} onPress={toggleCompose}>
              <Ionicons name={composing ? 'close' : 'add'} size={20} color={ic(composing ? 'close' : 'add')} />
            </Btn>
          </View>
        ) : undefined
      }
    >
      {isOwner && composing && (
        <>
          <SetGroup>
            <SetField label={T2('Cím', 'Title')} value={title} onChangeText={(v) => { setTitle(v); setFormErr(''); }} placeholder={T2('Mi az újdonság?', "What's new?")} editable={!busy} />
            <SetField label={T2('Szöveg', 'Text')} value={text} onChangeText={setText} placeholder={T2('Markdown is használható', 'Markdown works too')} multiline editable={!busy} />
          </SetGroup>
          {!!formErr && <Text style={[styles.formError, { paddingHorizontal: 30, marginTop: -12, marginBottom: 12 }]}>{tr(formErr)}</Text>}
          <SetGroup>
            <Btn style={styles.setRow} activeOpacity={0.6} onPress={publish} disabled={busy}>
              {busy ? (
                <ActivityIndicator size="small" color={C.soft} />
              ) : (
                <Text style={[styles.setLabel, { flex: 1, width: undefined, color: C.text, fontWeight: '700' }]}>{editId ? T2('Mentés', 'Save') : T2('Közzététel', 'Publish')}</Text>
              )}
            </Btn>
          </SetGroup>
        </>
      )}

      {posts === null && <ActivityIndicator style={{ marginTop: 40 }} color={C.soft} />}
      {!!error && <Text style={[styles.formError, { paddingHorizontal: 30, marginTop: 12 }]}>{tr(error)}</Text>}
      {posts !== null && posts.length === 0 && !error && (
        <Text style={[styles.repoNote, { textAlign: 'center', marginTop: 40 }]}>{T2('Még nincs bejegyzés.', 'No posts yet.')}</Text>
      )}
      {(posts || []).map((p) => (
        <View key={p.id || p.date} style={styles.setGroupWrap}>
          <View style={[styles.setGroup, { padding: 16 }]}>
            <View style={styles.rowCenter}>
              <Text style={[styles.sheetTitle, { flex: 1, marginTop: 0 }]}>{p.title}</Text>
              {isOwner && (
                <Btn style={[styles.miniBtn, { marginRight: 6 }]} onPress={() => startEdit(p)}>
                  <Ionicons name="create-outline" size={16} color={ic('create-outline')} />
                </Btn>
              )}
              {isOwner && (
                <Btn style={styles.miniBtn} onPress={() => remove(p)}>
                  <Ionicons name="close" size={16} color={ic('close')} />
                </Btn>
              )}
            </View>
            <Text style={styles.sheetMeta}>{tr(agoStr(p.date))}{p.edited ? ` · ${T2('szerkesztve', 'edited')}` : ''}</Text>
            {!!(p.body && p.body.trim()) && (
              <View style={{ marginTop: 10 }}>
                <MiniMd text={String(p.body).slice(0, 20000)} ctx={ctx} />
              </View>
            )}
            <BoardReactions
              list={reacts[p.id]}
              me={me}
              canReact={devMode || (!!token && !!(p.rx && p.rx.commit))}
              onToggle={(k) => toggleReact(p, k)}
            />
          </View>
        </View>
      ))}
    </SetShell>
  );
}

const NAV_H = 46;
const NAV_ICON = 21;
const NAV_W = 50;
const NAV_PAD = (NAV_W - NAV_ICON) / 2;

const TABS = [
  { key: 'home', label: 'Főoldal', icon: 'home-outline', iconActive: 'home', lw: 56, lwEn: 43 },
  { key: 'repos', label: 'Repók', icon: 'folder-outline', iconActive: 'folder', lw: 46, lwEn: 46 },
  { key: 'inbox', label: 'Értesítések', icon: 'notifications-outline', iconActive: 'notifications', lw: 84, lwEn: 86 },
  { key: 'feed', label: 'Explore', icon: 'compass-outline', iconActive: 'compass', lw: 54, lwEn: 54 },
];
const lwOf = (t) => (CUR_LANG === 'en' ? t.lwEn : t.lw);

function NavItem({ tab, index, position, unread, onPress }) {
  const p = position.interpolate({
    inputRange: [index - 1, index, index + 1],
    outputRange: [0, 1, 0],
    extrapolate: 'clamp',
  });
  const full = NAV_PAD + NAV_ICON + 8 + lwOf(tab) + 14;
  const width = p.interpolate({ inputRange: [0, 1], outputRange: [NAV_W, full] });
  const iconOff = p.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const labelOpacity = p.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0, 1] });

  return (
    <Pressable onPress={onPress}>
      <Animated.View style={[styles.navItem, { width }]}>
        <View style={styles.navIconBox}>
          <Animated.View style={[styles.navIconLayer, { opacity: iconOff }]}>
            <Ionicons name={tab.icon} size={NAV_ICON} color={C.muted} />
          </Animated.View>
          <Animated.View style={[styles.navIconLayer, { opacity: p }]}>
            <Ionicons name={tab.iconActive} size={NAV_ICON} color={NAV_GREEN} />
          </Animated.View>
          {tab.key === 'inbox' && unread > 0 && (
            <View style={styles.navBadge}>
              <Text style={styles.navBadgeText}>{unread}</Text>
            </View>
          )}
        </View>
        <Animated.Text
          numberOfLines={1}
          ellipsizeMode="clip"
          style={[styles.navLabel, { width: lwOf(tab), opacity: labelOpacity, color: NAV_GREEN }]}
        >
          {tr(tab.label)}
        </Animated.Text>
      </Animated.View>
    </Pressable>
  );
}

const NAV_GAP = 4;
const NAV_PADDING = 6;
const navFull = () => TABS.map((t) => NAV_PAD + NAV_ICON + 8 + lwOf(t) + 14);
const NAV_LEFT = TABS.map((_, i) => NAV_PADDING + i * (NAV_W + NAV_GAP));

function makePillEngine(pillL, pillW, squash, p0, geoFn) {
  const navGeo = { left: NAV_LEFT, full: navFull() };
  const geo = geoFn || (() => navGeo);
  const edgesAt = (pos) => {
    const { left, full } = geo();
    const n = left.length;
    if (n < 2) {
      const l0 = left[0] || 0;
      const w0 = full[0] || 0;
      return { l: l0, r: l0 + w0, w: w0 };
    }
    const p = clamp(pos, 0, n - 1);
    const i = Math.min(Math.floor(p), n - 2);
    const f = p - i;
    const l = left[i] + (left[i + 1] - left[i]) * f;
    const w = full[i] + (full[i + 1] - full[i]) * f;
    return { l, r: l + w, w };
  };
  const e0 = edgesAt(p0);
  const st = { lx: e0.l, lv: 0, rx: e0.r, rv: 0, tp: p0, prev: p0, dir: 1, raf: 0, last: 0 };
  pillL.setValue(e0.l);
  pillW.setValue(e0.w);

  const step = () => {
    st.raf = 0;
    const now = Date.now();
    const dt = Math.min(0.034, Math.max(0.001, (now - st.last) / 1000));
    st.last = now;
    const t = edgesAt(st.tp);
    const dp = st.tp - st.prev;
    st.prev = st.tp;
    if (Math.abs(dp) > 0.0004) st.dir = dp > 0 ? 1 : -1;
    const kF = 380, cF = 26;
    const kS = 150, cS = 10;
    const kl = st.dir > 0 ? kS : kF, cl = st.dir > 0 ? cS : cF;
    const kr = st.dir > 0 ? kF : kS, cr = st.dir > 0 ? cF : cS;
    const sub = 3;
    const h = dt / sub;
    for (let i = 0; i < sub; i++) {
      st.lv += (kl * (t.l - st.lx) - cl * st.lv) * h;
      st.lx += st.lv * h;
      st.rv += (kr * (t.r - st.rx) - cr * st.rv) * h;
      st.rx += st.rv * h;
    }
    if (st.rx < st.lx + 34) st.rx = st.lx + 34;
    const settled =
      Math.abs(t.l - st.lx) < 0.25 && Math.abs(t.r - st.rx) < 0.25 && Math.abs(st.lv) < 3 && Math.abs(st.rv) < 3;
    if (settled) {
      st.lx = t.l;
      st.rx = t.r;
      st.lv = 0;
      st.rv = 0;
      pillL.setValue(t.l);
      pillW.setValue(t.w);
      squash.setValue(0);
      return;
    }
    pillL.setValue(st.lx);
    pillW.setValue(st.rx - st.lx);
    squash.setValue(clamp(((st.rx - st.lx) - t.w) * 0.16, -3, 5));
    st.raf = requestAnimationFrame(step);
  };
  const kick = () => {
    if (!st.raf) {
      st.last = Date.now();
      st.raf = requestAnimationFrame(step);
    }
  };
  return {
    jump: (pos) => {
      const e = edgesAt(pos);
      st.lx = e.l;
      st.rx = e.r;
      st.lv = 0;
      st.rv = 0;
      st.tp = pos;
      st.prev = pos;
      pillL.setValue(e.l);
      pillW.setValue(e.w);
      squash.setValue(0);
    },
    setTarget: (pos) => {
      st.tp = pos;
      if (!FLUID_ON) {
        const e = edgesAt(pos);
        st.lx = e.l;
        st.rx = e.r;
        st.lv = 0;
        st.rv = 0;
        st.prev = pos;
        pillL.setValue(e.l);
        pillW.setValue(e.w);
        squash.setValue(0);
        return;
      }
      kick();
    },
    stop: () => {
      if (st.raf) cancelAnimationFrame(st.raf);
      st.raf = 0;
    },
  };
}

const NAV_STEP = 60;
const NAV_GROW = 4;
const NAV_GREEN = '#4ade80';
const NAV_DEPTH = {
  shadowColor: '#000',
  shadowOpacity: 0.65,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 5 },
  elevation: 10,
};
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function CapsuleNav({ position, onSelect, unread, getPos, onScrubEnd, scrollXJS, width }) {
  const depthOn = React.useContext(DepthContext).on;
  const h = useRef({});
  const pillL = useRef(new Animated.Value(0)).current;
  const pillW = useRef(new Animated.Value(0)).current;
  const squash = useRef(new Animated.Value(0)).current;
  const engine = useRef(null);
  if (!engine.current) engine.current = makePillEngine(pillL, pillW, squash, getPos ? getPos() : 0);
  useEffect(() => () => engine.current.stop(), []);
  const start = useRef({ pos: 0, dx: 0 });
  const dragPos = useRef(new Animated.Value(0)).current;
  const grow = useRef(new Animated.Value(0)).current;
  const animGrow = (to) =>
    Animated.timing(grow, { toValue: to, duration: 140, useNativeDriver: false }).start();
  const [dragging, setDragging] = useState(false);
  const settle = useRef(null);

  const target = (g) =>
    clamp(start.current.pos + (g.dx - start.current.dx) / NAV_STEP, 0, TABS.length - 1);

  const clearSettle = () => {
    if (settle.current) {
      clearInterval(settle.current);
      settle.current = null;
    }
  };
  useEffect(() => clearSettle, []);

  const finish = (g) => {
    const tab = Math.round(target(g));
    animGrow(0);
    Animated.timing(dragPos, { toValue: tab, duration: 160, useNativeDriver: false }).start();
    h.current.onScrubEnd(tab);
    const t0 = Date.now();
    clearSettle();
    settle.current = setInterval(() => {
      const elapsed = Date.now() - t0;
      const arrived = Math.abs(h.current.getPos() - tab) < 0.02;
      if (elapsed > 180 && (arrived || elapsed > 900)) {
        clearSettle();
        setDragging(false);
      }
    }, 30);
  };

  h.current = { getPos, onScrubEnd, finish };

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (_, g) => {
        clearSettle();
        dragPos.stopAnimation();
        const p = h.current.getPos();
        start.current = { pos: p, dx: g.dx };
        dragPos.setValue(p);
        setDragging(true);
        animGrow(1);
      },
      onPanResponderMove: (_, g) => dragPos.setValue(target(g)),
      onPanResponderRelease: (_, g) => h.current.finish(g),
      onPanResponderTerminate: (_, g) => h.current.finish(g),
    })
  ).current;

  const shown = dragging ? dragPos : position;

  useEffect(() => {
    const src = dragging ? dragPos : scrollXJS;
    const conv = dragging ? (v) => v : (v) => v / width;
    const id = src.addListener(({ value }) => engine.current.setTarget(conv(value)));
    engine.current.setTarget(h.current.getPos ? h.current.getPos() : 0);
    return () => src.removeListener(id);
  }, [dragging, width, scrollXJS, dragPos]);

  return (
    <View style={[styles.navWrap, BOTTOM_EXTRA > 0 && { bottom: BOTTOM_EXTRA + 14 }]} pointerEvents="box-none">
      <View
        style={[styles.capsule, depthOn && NAV_DEPTH]}
        {...pan.panHandlers}
        onTouchStart={() => animGrow(1)}
        onTouchEnd={() => animGrow(0)}
        onTouchCancel={() => animGrow(0)}
      >
        <GlassSheen r={40} k={0.7} inset={{ t: 1, r: 1, b: 1, l: 1 }} />
        <Animated.View
          pointerEvents="none"
          style={[
            styles.navPill,
            {
              top: Animated.add(
                grow.interpolate({ inputRange: [0, 1], outputRange: [NAV_PADDING, NAV_PADDING - NAV_GROW] }),
                Animated.multiply(squash, 0.5)
              ),
              height: Animated.subtract(
                grow.interpolate({ inputRange: [0, 1], outputRange: [NAV_H, NAV_H + 2 * NAV_GROW] }),
                squash
              ),
              left: Animated.subtract(pillL, grow.interpolate({ inputRange: [0, 1], outputRange: [0, NAV_GROW] })),
              width: Animated.add(pillW, grow.interpolate({ inputRange: [0, 1], outputRange: [0, 2 * NAV_GROW] })),
            },
          ]}
        >
          <GlassSheen r={NAV_H} size={{ w: Math.max(width, 480), h: NAV_H + 2 * NAV_GROW + 3 }} />
        </Animated.View>
        {TABS.map((t, i) => (
          <NavItem
            key={t.key}
            tab={t}
            index={i}
            position={shown}
            unread={unread}
            onPress={() => onSelect(i)}
          />
        ))}
      </View>
    </View>
  );
}

function MainApp({ token, onLogout }) {
  const { width } = useWindowDimensions();
  useLang();
  const [repos, setRepos] = useState(token ? [] : REPOS);
  const [user, setUser] = useState(token ? null : MOCK_USER);
  const [notifs, setNotifs] = useState(token ? [] : INITIAL_NOTIFS);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [repoFilter, setRepoFilter] = useState('all');
  const [newRepoOpen, setNewRepoOpen] = useState(false);
  const [repoSettings, setRepoSettings] = useState(null);
  const { pinnedKeys, setPinnedKeys, togglePin } = usePinnedRepos();
  const { watched, setWatched } = useWatchedRepos(token);
  const [listSheet, setListSheet] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [boardOpen, setBoardOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [repoView, setRepoView] = useState(null);
  const [threadView, setThreadView] = useState(null);
  const [importantIds, setImportantIds] = useState([]);
  const importantSet = useMemo(() => new Set(importantIds), [importantIds]);
  useEffect(() => {
    let alive = true;
    loadImportant().then((ids) => alive && setImportantIds((cur) => Array.from(new Set([...ids, ...cur]))));
    return () => {
      alive = false;
    };
  }, []);
  const doneRemoved = useRef(new Set());
  const [doneIds, setDoneIds] = useState([]);
  const doneSet = useMemo(() => new Set(doneIds), [doneIds]);
  const doneLoaded = useRef(false);
  useEffect(() => {
    let alive = true;
    loadDone().then((ids) => {
      if (!alive) return;
      setDoneIds((cur) => Array.from(new Set([...ids.filter((x) => !doneRemoved.current.has(x)), ...cur])));
      doneLoaded.current = true;
    });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (doneLoaded.current) saveDone(doneIds.length > 500 ? doneIds.slice(-500) : doneIds);
  }, [doneIds]);
  useEffect(() => {
    if (doneIds.some((id) => importantSet.has(id))) setDoneIds((cur) => cur.filter((id) => !importantSet.has(id)));
  }, [doneIds, importantSet]);
  const removeDone = (id) => {
    doneRemoved.current.add(id);
    setDoneIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur));
  };
  const toggleImportant = (n) => {
    const id = String(n.id);
    const becomes = !importantIds.includes(id);
    setImportantIds((cur) => {
      const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
      saveImportant(next);
      return next;
    });
    if (becomes) removeDone(id);
  };
  const toggleDone = (n, on) => {
    const id = String(n.id);
    const want = on === undefined ? !doneIds.includes(id) : !!on;
    if (!want) {
      removeDone(id);
      return;
    }
    if (importantIds.includes(id)) return;
    doneRemoved.current.delete(id);
    setDoneIds((cur) => (cur.includes(id) ? cur : [...cur, id]));
  };
  const openSheet = (sh) => (sh && sh.repo ? setRepoView(sh.repo) : setSelected(sh));

  const pagerRef = useRef(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const scrollXJS = useRef(new Animated.Value(0)).current;
  const position = useMemo(() => Animated.divide(scrollX, width), [scrollX, width]);
  const positionJS = useMemo(() => Animated.divide(scrollXJS, width), [scrollXJS, width]);
  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
        useNativeDriver: true,
        listener: (e) => scrollXJS.setValue(e.nativeEvent.contentOffset.x),
      }),
    [scrollX, scrollXJS]
  );

  const posRef = useRef(0);
  useEffect(() => {
    const id = scrollXJS.addListener(({ value }) => {
      posRef.current = value / width;
    });
    return () => scrollXJS.removeListener(id);
  }, [scrollXJS, width]);

  const loadBusy = useRef(false);
  const lastNotifSig = useRef('');
  const load = useCallback(
    async (silent) => {
      if (!token) return;
      const quiet = silent === true;
      if (quiet && loadBusy.current) return;
      loadBusy.current = true;
      if (!quiet) setRefreshing(true);
      try {
        const data = await loadAll(token);
        const sig = JSON.stringify(data.notifs.map((x) => [x.id, x.unread, x.time, x.title]));
        if (!quiet || sig !== lastNotifSig.current) {
          lastNotifSig.current = sig;
          setNotifs(data.notifs);
        }
        if (!quiet) {
          setUser(data.user);
          setRepos(data.repos);
          setLoadError('');
        }
      } catch (e) {
        if (e instanceof AuthError) {
          if (await tokenReallyInvalid(token)) {
            onLogout();
          } else if (!quiet) {
            setLoadError('Nem sikerült betölteni az adatokat. Húzd lefelé a frissítéshez.');
          }
        } else if (!quiet) {
          setLoadError('Nem sikerült betölteni az adatokat. Húzd lefelé a frissítéshez.');
        }
      } finally {
        loadBusy.current = false;
        if (!quiet) setRefreshing(false);
      }
    },
    [token, onLogout]
  );

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!token) return undefined;
    const iv = setInterval(() => {
      if (AppState.currentState === 'active') load(true);
    }, 60000);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') load(true);
    });
    return () => {
      clearInterval(iv);
      sub.remove();
    };
  }, [token, load]);

  const [latestRel, setLatestRel] = useState(null);
  useEffect(() => {
    let dead = false;
    const run = async () => {
      const r = await fetchLatestOctogit();
      if (!dead && r) setLatestRel(r);
    };
    run();
    const iv = setInterval(() => {
      if (AppState.currentState === 'active') run();
    }, 30 * 60000);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') run();
    });
    return () => {
      dead = true;
      clearInterval(iv);
      sub.remove();
    };
  }, []);
  const [boardNewest, setBoardNewest] = useState(0);
  const [boardSeen, setBoardSeen] = useState(null);
  const boardSeenRef = useRef(0);
  useEffect(() => {
    let alive = true;
    loadBoardSeen().then((v) => {
      if (!alive) return;
      boardSeenRef.current = Math.max(boardSeenRef.current, v);
      setBoardSeen(boardSeenRef.current);
    });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (!token) return undefined;
    let dead = false;
    const run = async () => {
      const t = await fetchBoardNewest(token);
      if (!dead && t !== null) setBoardNewest((cur) => (t > cur ? t : cur));
    };
    run();
    const iv = setInterval(() => {
      if (AppState.currentState === 'active') run();
    }, 10 * 60000);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') run();
    });
    return () => {
      dead = true;
      clearInterval(iv);
      sub.remove();
    };
  }, [token]);
  const boardNew = !!token && boardSeen !== null && boardNewest > boardSeen;
  const markBoardSeen = useCallback((ts) => {
    if (!ts) return;
    if (ts > boardSeenRef.current) {
      boardSeenRef.current = ts;
      saveBoardSeen(ts);
      setBoardSeen(ts);
    }
    setBoardNewest((cur) => (ts > cur ? ts : cur));
  }, []);
  const [ota, setOta] = useState(null);
  const [otaChecking, setOtaChecking] = useState(false);
  const [otaCheckedAt, setOtaCheckedAt] = useState(null);
  const checkOta = useCallback(async () => {
    if (!OTA_ENABLED) return null;
    setOtaChecking(true);
    try {
      const r = await ExpoUpdates.checkForUpdateAsync();
      const info = r && r.isAvailable ? otaFromManifest(r.manifest) : null;
      setOta((cur) => (cur && info && cur.id === info.id ? cur : info));
      setOtaCheckedAt(new Date());
      return info;
    } catch (e) {
      return null;
    } finally {
      setOtaChecking(false);
    }
  }, []);
  useEffect(() => {
    if (!OTA_ENABLED) return undefined;
    checkOta();
    const iv = setInterval(() => {
      if (AppState.currentState === 'active') checkOta();
    }, 30 * 60000);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') checkOta();
    });
    return () => {
      clearInterval(iv);
      sub.remove();
    };
  }, [checkOta]);
  const testActive = UPDATE_TEST && __DEV__ && !token;
  const releaseNewer = !!latestRel && verGt(latestRel.tag, appVersion());
  const updateAvail = testActive || !!ota || releaseNewer;
  const shownRel = testActive ? UPDATE_TEST_OTA : ota || (releaseNewer ? latestRel : null);

  const [dismissedTag, setDismissedTag] = useState(null);
  useEffect(() => {
    let alive = true;
    loadUpdateDismissed().then((v) => alive && setDismissedTag(v));
    return () => {
      alive = false;
    };
  }, []);
  const updateBanner =
    updateAvail && !!shownRel && dismissedTag !== null && dismissedTag !== shownRel.tag ? shownRel : null;
  const [bannerExpanded, setBannerExpanded] = useState(true);
  const collapseBanner = useCallback(() => setBannerExpanded(false), []);
  const hasBanner = !!updateBanner;
  const capsuleTouch = useRef(false);
  const onCapsuleTouch = useCallback(() => {
    capsuleTouch.current = true;
  }, []);
  const onRootTouch = useCallback(() => {
    if (capsuleTouch.current) {
      capsuleTouch.current = false;
      return;
    }
    setBannerExpanded(false);
  }, []);
  useEffect(() => {
    if (!hasBanner || !bannerExpanded) return undefined;
    const t = setTimeout(() => setBannerExpanded(false), 5000);
    return () => clearTimeout(t);
  }, [hasBanner, bannerExpanded]);
  const [updateOpen, setUpdateOpen] = useState(false);
  const openUpdateScreen = useCallback(() => setUpdateOpen(true), []);
  const openLatestRelease = useCallback(() => {
    setUpdateOpen(false);
    setTimeout(() => setRepoView({ ...OCTOGIT_REPO, relLatest: true }), 350);
  }, []);
  const installOta = useCallback(async () => {
    if (testActive) {
      await new Promise((r) => setTimeout(r, 1500));
      return;
    }
    await ExpoUpdates.fetchUpdateAsync();
    await ExpoUpdates.reloadAsync();
  }, [testActive]);
  const dismissUpdate = useCallback(() => {
    const tag = (shownRel && shownRel.tag) || '';
    setDismissedTag(tag);
    if (!testActive) saveUpdateDismissed(tag);
  }, [shownRel, testActive]);

  const [headerH, setHeaderH] = useState(TOP_INSET + 66);
  const onHeaderMeasure = useCallback((h) => setHeaderH((c) => (Math.abs(c - h) < 0.5 ? c : h)), []);
  const headerBlurTarget = useRef(null);

  const markAll = useCallback(() => {
    setNotifs((arr) => arr.map((n) => ({ ...n, unread: false })));
    if (token) markAllRead(token).catch(() => load(true));
  }, [token, load]);

  const starredSet = useMemo(
    () =>
      new Set(
        repos.filter((r) => r.scope.includes('starred')).map((r) => `${r.owner}/${r.name}`)
      ),
    [repos]
  );

  const allRepos = useMemo(() => {
    const wk = new Set(watched.map((r) => `${r.owner}/${r.name}`));
    const seen = new Set();
    const base = repos.map((r) => {
      const k = `${r.owner}/${r.name}`;
      seen.add(k);
      return wk.has(k) && !r.scope.includes('watching') ? { ...r, scope: [...r.scope, 'watching'] } : r;
    });
    return [...base, ...watched.filter((r) => !seen.has(`${r.owner}/${r.name}`))];
  }, [repos, watched]);

  const onRepoSaved = useCallback(
    (old, upd) => {
      const same = (r) => r.owner === old.owner && r.name === old.name;
      setRepos((prev) => prev.map((r) => (same(r) ? { ...r, name: upd.name, desc: upd.desc, isPrivate: upd.isPrivate, url: upd.url } : r)));
      if (upd.name !== old.name) {
        const ok = `${old.owner}/${old.name}`;
        const nk = `${old.owner}/${upd.name}`;
        setPinnedKeys((cur) => cur.map((k) => (k === ok ? nk : k)));
      }
    },
    [setPinnedKeys]
  );
  const onRepoDeleted = useCallback(
    (old) => {
      setRepos((prev) => prev.filter((r) => !(r.owner === old.owner && r.name === old.name)));
      setPinnedKeys((cur) => cur.filter((k) => k !== `${old.owner}/${old.name}`));
    },
    [setPinnedKeys]
  );

  const topLang = useMemo(() => {
    const count = {};
    repos.forEach((r) => {
      if (r.scope.includes('mine') && r.lang && r.lang !== '–') {
        count[r.lang] = (count[r.lang] || 0) + 1;
      }
    });
    const best = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
    return best || null;
  }, [repos]);

  const toggleStar = useCallback(
    (item) => {
      const full = `${item.owner}/${item.name}`;
      const same = (r) => `${r.owner}/${r.name}` === full;
      const wasStarred = starredSet.has(full);

      setRepos((prev) => {
        if (wasStarred) {
          return prev.flatMap((r) => {
            if (!same(r)) return [r];
            const scope = r.scope.filter((x) => x !== 'starred');
            return scope.length ? [{ ...r, scope }] : [];
          });
        }
        if (prev.some(same)) {
          return prev.map((r) => (same(r) ? { ...r, scope: [...r.scope, 'starred'] } : r));
        }
        return [
          ...prev,
          {
            id: String(item.id),
            owner: item.owner,
            name: item.name,
            desc: item.desc,
            lang: item.lang,
            stars: item.stars,
            forks: item.forks,
            updated: item.updated || '',
            isPrivate: false,
            scope: ['starred'],
            url: item.url,
          },
        ];
      });

      if (token) {
        const call = wasStarred ? unstarRepo : starRepo;
        call(token, item.owner, item.name).catch(() => {
          setLoadError('Nem sikerült a csillagozás. Húzd lefelé a frissítéshez.');
          load();
        });
      }
    },
    [starredSet, token, load]
  );
  const watchedSet = useMemo(
    () => new Set(allRepos.filter((r) => r.scope.includes('watching')).map((r) => `${r.owner}/${r.name}`)),
    [allRepos]
  );

  const toggleWatch = useCallback(
    (item) => {
      const full = `${item.owner}/${item.name}`;
      const same = (r) => `${r.owner}/${r.name}` === full;
      const was = watchedSet.has(full);
      const entry = {
        id: `w${item.id}`,
        owner: item.owner,
        name: item.name,
        desc: item.desc || '',
        lang: item.lang || '–',
        stars: item.stars || 0,
        forks: item.forks || 0,
        updated: item.updated || '',
        isPrivate: false,
        scope: ['watching'],
        url: item.url,
      };
      const apply = (on) => {
        if (on) {
          setWatched((cur) => (cur.some(same) ? cur : [...cur, entry]));
        } else {
          setWatched((cur) => cur.filter((r) => !same(r)));
          setRepos((prev) =>
            prev.flatMap((r) => {
              if (!same(r)) return [r];
              const scope = r.scope.filter((x) => x !== 'watching');
              return scope.length ? [{ ...r, scope }] : [];
            })
          );
        }
      };
      apply(!was);
      if (token) {
        const call = was ? unwatchRepo(token, item.owner, item.name) : watchRepo(token, item.owner, item.name);
        call.catch((e) => {
          apply(was);
          appAlert(
            tr('Figyelés'),
            `${tr('Nem sikerült módosítani a figyelést.')} (${e && e.status ? e.status : e && e.message ? e.message : '?'})\n${tr('Ehhez a GitHub-bejelentkezésnek kell a „notifications” vagy a „repo” jogosultság.')}`
          );
        });
      }
    },
    [watchedSet, token, setWatched]
  );
  const ghLinkCtx = useMemo(
    () => ({ token, starredSet, onToggleStar: toggleStar, watchedSet, onToggleWatch: toggleWatch }),
    [token, starredSet, toggleStar, watchedSet, toggleWatch]
  );

  const createNewRepo = useCallback(
    async ({ name, description, isPrivate }) => {
      try {
        let repo;
        if (token) {
          repo = await createRepo(token, { name, description, isPrivate });
        } else {
          const login = user ? user.login : 'octogit-demo';
          repo = {
            id: `new-${Date.now()}`,
            owner: login,
            name,
            desc: description,
            lang: '–',
            stars: 0,
            forks: 0,
            updated: 'most',
            isPrivate,
            scope: ['mine'],
            url: `https://github.com/${login}/${name}`,
          };
        }
        setRepos((prev) => [repo, ...prev]);
        setRepoFilter('all');
        setNewRepoOpen(false);
        return { ok: true };
      } catch (e) {
        if (e instanceof AuthError) {
          if (await tokenReallyInvalid(token)) {
            onLogout();
            return { ok: false, error: 'Lejárt a bejelentkezés.' };
          }
          return { ok: false, error: 'Nem sikerült létrehozni a repót.' };
        }
        if (e instanceof ApiError && e.status === 422) {
          return { ok: false, error: 'Ilyen nevű repód már van, vagy érvénytelen a név.' };
        }
        return { ok: false, error: 'Nem sikerült létrehozni a repót.' };
      }
    },
    [token, user, onLogout]
  );

  const openNewRepo = useCallback(() => setNewRepoOpen(true), []);

  const showList = useCallback(
    async (title, empty, loader) => {
      setListSheet({ title, empty, loading: true, items: [] });
      try {
        const items = await loader();
        setListSheet({ title, empty, loading: false, items });
      } catch (e) {
        if (e instanceof AuthError && (await tokenReallyInvalid(token))) {
          setListSheet(null);
          onLogout();
        } else {
          setListSheet({ title, empty: 'Nem sikerült betölteni.', loading: false, items: [] });
        }
      }
    },
    [onLogout, token]
  );

  const scrollToPos = (pos, animated) => {
    const node = pagerRef.current?.getNode?.() ?? pagerRef.current;
    node?.scrollTo({ x: pos * width, animated });
  };
  const goTo = (i) => scrollToPos(i, true);

  const unread = notifs.filter((n) => n.unread).length;
  const openProfile = useCallback(() => setProfileOpen(true), []);

  const openNotif = (n) => {
    setNotifs((arr) => arr.map((x) => (x.id === n.id ? { ...x, unread: false } : x)));
    if (token && n.unread) markThreadRead(token, n.id).catch(() => load(true));
    if (!token) {
      setSelected(notifSheet(n));
      return;
    }
    const parts = String(n.repo || '').split('/');
    setThreadView({ notif: n, owner: parts[0], name: parts[1] });
  };

  const threadFallback = (info) => {
    const tv = threadView;
    setThreadView(null);
    if (!tv || !tv.notif) return;
    setTimeout(() => {
      if (info && info.relId) {
        setRepoView({ owner: tv.owner, name: tv.name, desc: '', lang: '', stars: null, forks: null, isPrivate: false, relId: info.relId });
      } else {
        const sh = notifSheet(tv.notif);
        setSelected({ ...sh, url: (info && info.url) || sh.url });
      }
    }, 350);
  };

  const handleMenu = (key) => {
    if (key === 'update') {
      setProfileOpen(false);
      setTimeout(() => setUpdateOpen(true), 350);
      return;
    }
    if (key === 'starred') {
      setProfileOpen(false);
      setTimeout(() => {
        setRepoFilter('starred');
        goTo(1);
      }, 350);
      return;
    }
    if (key === 'orgs') {
      showList('Szervezetek', 'Nem vagy tagja egy szervezetnek sem.', () =>
        token ? fetchOrgs(token) : Promise.resolve(MOCK_ORGS)
      );
    } else if (key === 'gists') {
      showList('Gist-ek', 'Még nincs gist-ed.', () =>
        token ? fetchGists(token) : Promise.resolve(MOCK_GISTS)
      );
    } else if (key === 'settings') {
      setSettingsOpen(true);
    } else if (key === 'about') {
      setAboutOpen(true);
    } else if (key === 'board') {
      setBoardOpen(true);
    }
  };

  return (
    <MeContext.Provider value={(user && user.login) || ''}>
    <GhLinkContext.Provider value={ghLinkCtx}>
    <View style={styles.containerMain} onTouchStart={bannerExpanded ? onRootTouch : undefined}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      <Header
        position={position}
        scrollXJS={scrollXJS}
        width={width}
        onProfile={openProfile}
        onMarkAll={markAll}
        onAdd={openNewRepo}
        user={user}
        updateAvail={updateAvail}
        boardNew={boardNew}
        updateBanner={updateBanner}
        updateExpanded={bannerExpanded}
        onUpdatePress={openUpdateScreen}
        onUpdateDismiss={dismissUpdate}
        onUpdateCollapse={collapseBanner}
        onMeasure={onHeaderMeasure}
        notice={loadError}
        blurTarget={headerBlurTarget}
        onCapsuleTouch={onCapsuleTouch}
      />

      <HeaderInsetContext.Provider value={headerH}>
      <HeaderBlurSource targetRef={headerBlurTarget}>
      <Animated.ScrollView
        ref={pagerRef}
        style={styles.flex}
        horizontal
        pagingEnabled
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        onScroll={onScroll}
      >
        <View style={{ width }}>
          <HomeScreen
            repos={allRepos}
            notifs={notifs}
            onOpen={openSheet}
            onOpenNotif={openNotif}
            onToggleDone={toggleDone}
            doneSet={doneSet}
            onToggleImportant={toggleImportant}
            importantSet={importantSet}
            onSeeRepos={() => goTo(1)}
            onSeeNotifs={() => goTo(2)}
            refreshing={refreshing}
            onRefresh={token ? load : undefined}
            pinnedKeys={pinnedKeys}
            onTogglePin={togglePin}
          />
        </View>
        <View style={{ width }}>
          <ReposScreen
            repos={allRepos}
            filter={repoFilter}
            onFilter={setRepoFilter}
            onOpen={openSheet}
            onSettings={setRepoSettings}
            onToggleWatch={toggleWatch}
            onToggleStar={toggleStar}
            refreshing={refreshing}
            onRefresh={token ? load : undefined}
          />
        </View>
        <View style={{ width }}>
          <NotificationsScreen
            notifs={notifs}
            onOpenNotif={openNotif}
            onToggleDone={toggleDone}
            doneSet={doneSet}
            onToggleImportant={toggleImportant}
            importantSet={importantSet}
            refreshing={refreshing}
            onRefresh={token ? load : undefined}
          />
        </View>
        <View style={{ width }}>
          <ExploreScreen
            token={token}
            login={user ? user.login : null}
            starredSet={starredSet}
            watchedSet={watchedSet}
            onToggleStar={toggleStar}
            onToggleWatch={toggleWatch}
            onOpen={openSheet}
          />
        </View>
      </Animated.ScrollView>
      </HeaderBlurSource>
      </HeaderInsetContext.Provider>

      <CapsuleNav
        position={positionJS}
        onSelect={goTo}
        unread={unread}
        getPos={() => posRef.current}
        onScrubEnd={goTo}
        scrollXJS={scrollXJS}
        width={width}
      />
      <ProfileModal
        user={user || MOCK_USER}
        visible={profileOpen}
        onClose={() => setProfileOpen(false)}
        onLogout={onLogout}
        onMenu={handleMenu}
        updateAvail={updateAvail}
        boardNew={boardNew}
      >
        <ListSheet data={listSheet} onClose={() => setListSheet(null)} />
        <AboutScreen
          visible={aboutOpen}
          token={token}
          starredSet={starredSet}
          onToggleStar={toggleStar}
          onOpenRepo={(it) => {
            setAboutOpen(false);
            setProfileOpen(false);
            setTimeout(
              () =>
                setRepoView({
                  owner: it.owner,
                  name: it.name,
                  desc: it.desc,
                  lang: it.lang,
                  stars: it.stars,
                  forks: it.forks,
                  isPrivate: false,
                  url: it.url,
                }),
              350
            );
          }}
          onClose={() => setAboutOpen(false)}
        />
        <BoardScreen
          visible={boardOpen}
          token={token}
          user={user}
          onSeen={markBoardSeen}
          onClose={() => setBoardOpen(false)}
        />
        <SettingsScreen
          visible={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          user={user}
        />
      </ProfileModal>
      <UpdateScreen
        visible={updateOpen}
        onClose={() => setUpdateOpen(false)}
        update={shownRel}
        checking={otaChecking}
        checkedAt={otaCheckedAt}
        onCheck={checkOta}
        onInstall={installOta}
        onOpenRelease={openLatestRelease}
      />
      <DetailSheet selected={selected} onClose={() => setSelected(null)} />
      {!!threadView && (
        <ThreadScreen
          target={threadView}
          token={token}
          onClose={() => setThreadView(null)}
          onFallback={threadFallback}
          onChanged={() => load(true)}
        />
      )}
      {!!repoView && (
        <RepoScreen repo={repoView} token={token} starredSet={starredSet} onToggleStar={toggleStar} onClose={() => setRepoView(null)} />
      )}
      {!!repoSettings && (
        <RepoSettingsScreen
          repo={repoSettings}
          token={token}
          onClose={() => setRepoSettings(null)}
          onSaved={onRepoSaved}
          onDeleted={onRepoDeleted}
        />
      )}
      <NewRepoModal
        visible={newRepoOpen}
        onClose={() => setNewRepoOpen(false)}
        onCreate={createNewRepo}
      />
      <GhIncomingLinks />
    </View>
    </GhLinkContext.Provider>
    </MeContext.Provider>
  );
}

const LOGIN_PAD_BOTTOM = 40;

function LoginScreen({ onLoggedIn }) {
  useLang();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [kbOpen, setKbOpen] = useState(false);
  const fade = useRef(new Animated.Value(1)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const bottomRef = useRef(null);
  const barBottom = useRef(null);
  const kbOpenRef = useRef(false);
  const baseH = useRef(Dimensions.get('window').height);
  const kbHRef = useRef(Math.round(Dimensions.get('window').height * 0.4));
  const logoLift = useRef(new Animated.Value(0)).current;
  const lay = useRef({ bottomY: 0, centerY: 0, logoY: 0, logoH: 0 });
  const moveTo = useCallback(
    (v, logoV = 0) => {
      const cfg = { duration: 250, easing: Easing.out(Easing.cubic), useNativeDriver: true };
      Animated.parallel([
        Animated.timing(lift, { toValue: v, ...cfg }),
        Animated.timing(logoLift, { toValue: logoV, ...cfg }),
      ]).start();
    },
    [lift, logoLift]
  );
  const liftFor = (kbH, screenY) => {
    if (barBottom.current == null) return 0;
    const winH = Dimensions.get('window').height;
    const kbTop = Math.min(screenY == null ? Infinity : screenY, winH - kbH);
    const overlap = barBottom.current - kbTop;
    return overlap > 0 ? -(overlap + 2) : 0;
  };
  const logoFor = (liftVal) => {
    const L = lay.current;
    const logoTop = L.centerY + L.logoY;
    const logoBottom = logoTop + L.logoH;
    const blockTop = L.bottomY + liftVal;
    const overlap = logoBottom + 14 - blockTop;
    if (overlap <= 0) return 0;
    const maxUp = Math.max(0, logoTop - 70);
    return -Math.min(overlap, maxUp);
  };
  const goTo = (kbH, screenY) => {
    const l = liftFor(kbH, screenY);
    moveTo(l, logoFor(l));
  };
  const onWrapLayout = (e) => {
    if (kbOpenRef.current) return;
    const { y, height } = e.nativeEvent.layout;
    barBottom.current = y + height - LOGIN_PAD_BOTTOM;
  };
  const onInputFocus = () => {
    kbOpenRef.current = true;
    setKbOpen(true);
    if (Platform.OS !== 'ios') goTo(kbHRef.current);
  };
  const onInputBlur = () => {
    kbOpenRef.current = false;
    setKbOpen(false);
    if (Platform.OS !== 'ios') moveTo(0);
  };
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const a = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      kbOpenRef.current = true;
      setKbOpen(true);
      if (ios) return;
      const kbH = e.endCoordinates.height;
      kbHRef.current = kbH;
      const winH = Dimensions.get('window').height;
      if (baseH.current - winH > kbH * 0.5) moveTo(0);
      else goTo(kbH, e.endCoordinates.screenY);
    });
    const b = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => {
      kbOpenRef.current = false;
      setKbOpen(false);
      moveTo(0);
    });
    return () => {
      a.remove();
      b.remove();
    };
  }, [moveTo]);
  useEffect(() => {
    Animated.timing(fade, { toValue: kbOpen ? 0 : 1, duration: 200, useNativeDriver: true }).start();
  }, [kbOpen, fade]);

  const login = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await signInWithBrowser();
      if (res.ok) {
        onLoggedIn(res.token);
        return;
      }
      if (res.reason !== 'cancel' && res.reason !== 'dismiss') {
        setError('Nem sikerült a bejelentkezés. Próbáld újra.');
      }
    } catch (e) {
      setError('Nem sikerült a bejelentkezés. Ellenőrizd az internetkapcsolatot.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      onLayout={onWrapLayout}
      style={styles.loginWrap}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <View
        style={styles.loginCenter}
        pointerEvents="none"
        onLayout={(e) => {
          lay.current.centerY = e.nativeEvent.layout.y;
        }}
      >
        <Animated.View
          style={[styles.loginLogo, { transform: [{ translateY: logoLift }] }]}
          onLayout={(e) => {
            lay.current.logoY = e.nativeEvent.layout.y;
            lay.current.logoH = e.nativeEvent.layout.height;
          }}
        >
          <Image source={OCTO_SPRITE} style={styles.loginLogoImg} resizeMode="contain" />
        </Animated.View>
        <Animated.View style={{ opacity: fade, alignItems: 'center' }}>
          <Text style={styles.loginTitle}>{tr('Üdv!')}</Text>
          <Text style={styles.loginSub}>{tr('Lépj be a GitHub-fiókoddal.')}</Text>
        </Animated.View>
      </View>

      <Animated.View
        ref={bottomRef}
        collapsable={false}
        onLayout={(e) => {
          lay.current.bottomY = e.nativeEvent.layout.y;
        }}
        style={[styles.loginBottom, { transform: [{ translateY: lift }] }]}
      >
        <View style={{ gap: 12 }}>
          {!!error && <Text style={styles.loginError}>{tr(error)}</Text>}
          <Btn
            style={[styles.loginBtn, busy && { opacity: 0.6 }]}
            activeOpacity={0.85}
            onPress={login}
            disabled={busy}
          >
            {busy ? (
              <ActivityIndicator color={C.text} />
            ) : (
              <>
                <Ionicons name="logo-github" size={20} color={C.text} />
                <Text style={styles.loginBtnText}>{tr('Bejelentkezés GitHubbal')}</Text>
              </>
            )}
          </Btn>
        </View>

        {__DEV__ && (
          <Btn
            style={styles.devLink}
            activeOpacity={0.7}
            onPress={() => onLoggedIn(null)}
          >
            <Text style={styles.devLinkText}>{tr('Belépés fejlesztőként')}</Text>
          </Btn>
        )}
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

export default function App() {
  const Provider = SafeAreaLib && SafeAreaLib.SafeAreaProvider ? SafeAreaLib.SafeAreaProvider : React.Fragment;
  const [depthOn, setDepthOn] = useState(true);
  useEffect(() => {
    let alive = true;
    loadDepthPref().then((v) => alive && setDepthOn(v));
    return () => {
      alive = false;
    };
  }, []);
  const setDepth = useCallback((v) => {
    setDepthOn(v);
    saveDepthPref(v);
  }, []);
  const depthValue = useMemo(() => ({ on: depthOn, set: setDepth }), [depthOn, setDepth]);
  const [fluidOn, setFluidOn] = useState(true);
  FLUID_ON = fluidOn;
  useEffect(() => {
    let alive = true;
    loadFluidPref().then((v) => alive && setFluidOn(v));
    return () => {
      alive = false;
    };
  }, []);
  const setFluid = useCallback((v) => {
    FLUID_ON = v;
    setFluidOn(v);
    saveFluidPref(v);
  }, []);
  const fluidValue = useMemo(() => ({ on: fluidOn, set: setFluid }), [fluidOn, setFluid]);
  const [linksOn, setLinksOn] = useState(true);
  LINKS_IN_APP = linksOn;
  useEffect(() => {
    let alive = true;
    loadLinksPref().then((v) => alive && setLinksOn(v));
    return () => {
      alive = false;
    };
  }, []);
  const setLinks = useCallback((v) => {
    setLinksOn(v);
    saveLinksPref(v);
  }, []);
  const linksValue = useMemo(() => ({ on: linksOn, set: setLinks }), [linksOn, setLinks]);
  return (
    <Provider>
      <DepthContext.Provider value={depthValue}>
        <FluidContext.Provider value={fluidValue}>
          <LinksPrefContext.Provider value={linksValue}>
            <InsetBridge>
              <AppRoot />
            </InsetBridge>
          </LinksPrefContext.Provider>
        </FluidContext.Provider>
      </DepthContext.Provider>
    </Provider>
  );
}

function AppRoot() {
  React.useContext(BottomExtraContext);
  const [status, setStatus] = useState('loading');
  const [token, setToken] = useState(null);
  const [retryKey, setRetryKey] = useState(0);
  const [sysLang, setSysLang] = useState(deviceLang);
  const [langPref, setLangPref] = useState('system');
  const lang = langPref === 'system' ? sysLang : langPref;
  CUR_LANG = lang;
  const changeLangPref = useCallback((v) => {
    setLangPref(v);
    saveLangPref(v);
  }, []);
  const langValue = useMemo(() => ({ lang, pref: langPref, setPref: changeLangPref }), [lang, langPref, changeLangPref]);

  useEffect(() => {
    let alive = true;
    loadLangPref().then((v) => alive && setLangPref(v));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') setSysLang(deviceLang());
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    let alive = true;
    getStoredToken()
      .then((t) => {
        if (!alive) return;
        setToken(t || null);
        setStatus(t ? 'in' : 'out');
      })
      .catch(() => {
        if (alive) setStatus('error');
      });
    return () => {
      alive = false;
    };
  }, [retryKey]);

  const handleLogout = useCallback(async () => {
    await signOut();
    setToken(null);
    setStatus('out');
  }, []);

  let screen;
  if (status === 'loading') {
    screen = (
      <View style={[styles.container, { alignItems: 'center', justifyContent: 'center' }]}>
        <BootLoader label={CUR_LANG === 'hu' ? 'Bejelentkezés keresése…' : 'Looking for your sign-in…'} />
      </View>
    );
  } else if (status === 'error') {
    screen = (
      <View style={[styles.container, { alignItems: 'center', justifyContent: 'center', padding: 24 }]}>
        <Text style={{ color: C.soft, fontSize: 15, textAlign: 'center', marginBottom: 16 }}>
          {CUR_LANG === 'hu'
            ? 'Nem sikerült elérni a mentett bejelentkezést. Oldd fel a telefont, majd próbáld újra.'
            : 'Could not access the saved sign-in. Unlock your phone and try again.'}
        </Text>
        <Pressable
          style={styles.primaryBtn}
          onPress={() => {
            setStatus('loading');
            setRetryKey((k) => k + 1);
          }}
        >
          <Text style={styles.primaryBtnText}>{CUR_LANG === 'hu' ? 'Újra' : 'Retry'}</Text>
        </Pressable>
      </View>
    );
  } else if (status === 'out') {
    screen = (
      <LoginScreen
        onLoggedIn={(t) => {
          setToken(t || null);
          setStatus('in');
        }}
      />
    );
  } else {
    screen = <MainApp token={token} onLogout={handleLogout} />;
  }
  return (
    <LangContext.Provider value={langValue}>
      {screen}
      <AppAlertHost />
    </LangContext.Provider>
  );
}

const styles = StyleSheet.create({
  loginWrap: { flex: 1, backgroundColor: C.bg, paddingHorizontal: 24, paddingBottom: LOGIN_PAD_BOTTOM },
  loginCenter: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loginLogo: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: C.gray,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginLogoImg: { width: 66, height: Math.round(66 * OCTO_SPRITE_RATIO) },
  loginTitle: { color: C.text, fontSize: 28, fontWeight: '800', marginTop: 24 },
  loginSub: {
    color: C.muted,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 10,
    paddingHorizontal: 12,
  },
  loginBottom: { gap: 12 },
  topError: {
    position: 'absolute',
    top: (Platform.OS === 'android' ? StatusBar.currentHeight || 24 : 54) + 12,
    left: 24,
    right: 24,
    alignItems: 'center',
    zIndex: 10,
  },
  topErrorText: {
    color: '#ff6b6b',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    backgroundColor: 'rgba(255,107,107,0.12)',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 8,
    overflow: 'hidden',
  },
  loginError: { color: '#ff6b6b', fontSize: 13, textAlign: 'center' },
  loginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    height: 60,
    borderRadius: 25,
    backgroundColor: '#2ea043',
  },
  loginBtnText: { color: C.text, fontSize: 16, fontWeight: '700' },
  devLink: { alignItems: 'center', paddingVertical: 10 },
  devLinkText: { color: C.muted, fontSize: 14, fontWeight: '600' },
  devBox: { flexDirection: 'row', gap: 10 },
  devInput: {
    flex: 1,
    height: 48,
    borderRadius: SQ,
    paddingHorizontal: 18,
    backgroundColor: C.gray,
    color: C.text,
    fontSize: 15,
  },
  devSubmit: {
    height: 48,
    paddingHorizontal: 22,
    borderRadius: SQ,
    backgroundColor: C.btn,
    ...GLASS,
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    flex: 1,
    backgroundColor: C.bg,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 44,
  },
  flex: { flex: 1 },
  rowCenter: { flexDirection: 'row', alignItems: 'center' },
  listPad: { paddingHorizontal: 14 },
  empty: { color: C.muted, fontSize: 14, paddingVertical: 24, textAlign: 'center' },

  containerMain: { flex: 1, backgroundColor: C.bg },
  headerWrap: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 20, paddingTop: TOP_INSET },
  headerGlass: { overflow: 'hidden' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    zIndex: 20,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: C.gray,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: C.text, fontSize: 18, fontWeight: '800' },
  avatarImg: { width: '100%', height: '100%', borderRadius: 21 },
  avatarDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: '#ef4444',
    borderWidth: 2,
    borderColor: C.bg,
  },
  updatePill: {
    flexShrink: 1,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: SQ,
    overflow: 'hidden',
  },
  updateOverlay: {
    position: 'absolute',
    backgroundColor: '#f5f5f5',
    overflow: 'hidden',
  },
  updateBig: {
    position: 'absolute',
    left: 0,
    top: 0,
    height: UPD_BIG_H,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    paddingRight: 6,
  },
  updateBigMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, height: '100%' },
  updateBigIcon: {
    width: 44,
    height: 44,
    borderRadius: SQ,
    backgroundColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  updateBigTitle: { color: '#000', fontSize: 16, fontWeight: '800' },
  updateBigSub: { color: '#555', fontSize: 13, marginTop: 2 },
  updateBigClose: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  updatePillRow: { position: 'absolute', left: 0, top: 0, flexDirection: 'row', alignItems: 'center' },
  updatePillMain: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 12,
    paddingRight: 4,
    height: '100%',
  },
  updatePillTitle: { color: '#000', fontSize: 13, fontWeight: '800' },
  updatePillSub: { color: '#555', fontSize: 11, marginTop: -1 },
  updatePillClose: {
    width: 34,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: 'rgba(0,0,0,0.15)',
  },
  headerTitle: { color: C.text, fontSize: 22, fontWeight: '800' },
  headerTitleBox: { flex: 1, height: 30, justifyContent: 'center' },
  headerRightSlot: { width: 40, height: 40 },
  headerLayer: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  roundBtn: {
    width: 40,
    height: 40,
    borderRadius: SQ,
    backgroundColor: C.btn,
    ...GLASS,
    alignItems: 'center',
    justifyContent: 'center',
  },

  search: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: 14,
    marginHorizontal: 14,
    marginTop: 2,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: { flex: 1, color: C.text, fontSize: 14, paddingVertical: 11 },
  chipRow: { paddingHorizontal: 14, paddingVertical: 10, gap: 8, alignItems: 'center' },
  chip: {
    height: 36,
    minWidth: 64,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    borderRadius: SQ,
    backgroundColor: C.btn,
    borderWidth: 1,
    borderColor: C.btn,
    ...GLASS,
  },
  chipOn: { backgroundColor: C.btnHi, borderColor: C.btnHi },
  chipText: { color: C.soft, fontSize: 13, fontWeight: '600', textAlign: 'center', includeFontPadding: false },
  chipTextOn: { color: C.text },
  chipRowSm: { paddingHorizontal: 12, paddingVertical: 8, gap: 6 },
  chipSm: { height: 30, minWidth: 0, paddingHorizontal: 11, borderRadius: SQ },
  chipTextSm: { fontSize: 12.5 },
  setScreen: { flex: 1, backgroundColor: C.bg },
  setTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: 14, paddingBottom: 10 },
  setTopBtn: { minWidth: 64, height: 36, justifyContent: 'center' },
  setTopText: { color: C.text, fontSize: 16, fontWeight: '500' },
  setTopTitle: { color: C.text, fontSize: 17, fontWeight: '700' },
  setAccount: { alignItems: 'center', paddingTop: 8, paddingBottom: 18 },
  setAvatar: { width: 84, height: 84, borderRadius: 42, backgroundColor: C.gray },
  setAvatarText: { color: C.text, fontSize: 32, fontWeight: '700' },
  setAccName: { color: C.text, fontSize: 20, fontWeight: '700', marginTop: 10, paddingHorizontal: 24 },
  setAccLogin: { color: C.muted, fontSize: 14, marginTop: 2 },
  setGroupWrap: { marginBottom: 22, paddingHorizontal: 16 },
  setGroupTitle: { color: C.muted, fontSize: 12.5, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.4, paddingHorizontal: 14, paddingBottom: 7 },
  setGroup: { backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.gray, overflow: 'hidden' },
  setSep: { height: StyleSheet.hairlineWidth, backgroundColor: C.grayHi, marginLeft: 14 },
  setRow: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: 14, paddingVertical: 10, gap: 10 },
  setLabel: { color: C.soft, fontSize: 15, width: 104 },
  setInput: { flex: 1, color: C.text, fontSize: 15, padding: 0 },
  setFooter: { color: C.muted, fontSize: 12.5, paddingHorizontal: 14, paddingTop: 7 },
  updScreenIcon: { width: 76, height: 76, borderRadius: 38, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  updLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 4 },
  updDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#4ade80', marginTop: 8 },
  updLineText: { flex: 1, color: C.text, fontSize: 15, lineHeight: 21 },
  updInstallBtn: { marginTop: 0, flexDirection: 'row', justifyContent: 'center' },
  updBlueBtn: { backgroundColor: '#0a84ff' },
  updUpToDate: { alignItems: 'center', marginTop: 28, marginBottom: 30, paddingHorizontal: 16 },
  updLogoWrap: { width: 112, height: 112, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  updCheckBadge: {
    position: 'absolute',
    right: 2,
    bottom: 4,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#22c55e',
    borderWidth: 3,
    borderColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  updUpTitle: { color: C.text, fontSize: 24, fontWeight: '800' },
  updVerPill: { marginTop: 18, paddingHorizontal: 16, paddingVertical: 7, borderRadius: 999, backgroundColor: C.card, borderWidth: 1, borderColor: C.gray },
  updVerPillText: { color: C.soft, fontSize: 14, fontWeight: '700' },
  updCheckedAt: { color: C.muted, fontSize: 12.5, marginTop: 12, textAlign: 'center' },
  swTrack: { position: 'absolute', left: 0, top: 0, width: SW_W, height: SW_H, borderRadius: SQ, borderWidth: 1 },
  swThumb: { position: 'absolute', left: SW_PAD, top: SW_PAD, width: SW_D, height: SW_D, borderRadius: SW_THUMB_R, backgroundColor: C.text, alignItems: 'center', justifyContent: 'center' },
  segWrap: { paddingHorizontal: 14, paddingTop: 14, paddingBottom: 10 },
  segPill: { flexDirection: 'row', height: 44, borderRadius: 22, backgroundColor: C.gray, padding: 4 },
  segThumb: { position: 'absolute', borderRadius: 40, backgroundColor: C.btnHi, ...GLASS },
  pullWrap: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', zIndex: 10, elevation: 10 },
  pullDisc: {
    width: PULL_D,
    height: PULL_D,
    borderRadius: PULL_D / 2,
    backgroundColor: C.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  pullChipWrap: { position: 'absolute', top: 10, left: 0, right: 0, alignItems: 'flex-end', zIndex: 9, elevation: 9 },
  pullChip: {
    height: 30,
    borderRadius: 15,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  pullChipText: { color: C.soft, fontSize: 12.5, fontWeight: '600', marginLeft: 5 },


  segItem: { flex: 1, alignItems: 'center', justifyContent: 'center', zIndex: 2, elevation: 4 },
  segOnLayer: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  segText: { color: C.muted, fontSize: 13.5, fontWeight: '600', includeFontPadding: false },
  segTextOn: { color: C.text },

  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: 16,
    padding: 12,
    marginBottom: 8,
    gap: 12,
  },
  swipeCap: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: 16,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swipeCapInner: { width: 80, alignItems: 'center', gap: 3 },
  swipeCapLabel: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
  cardIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: C.gray,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 2,
  },
  cardOwner: { color: C.muted, fontSize: 12, flexShrink: 1 },
  cardTitle: { color: C.text, fontSize: 15, fontWeight: '700', marginTop: 3 },
  cardDesc: { color: C.soft, fontSize: 13, marginTop: 4, lineHeight: 18 },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 12, flexWrap: 'wrap' },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { color: C.muted, fontSize: 12 },
  unreadDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: C.text,
    marginLeft: 6,
  },
  tinyPill: {
    backgroundColor: C.gray,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginLeft: 8,
  },
  tinyPillText: { color: C.soft, fontSize: 11, fontWeight: '600' },

  feedBanner: { width: '100%', aspectRatio: 2, borderRadius: 10, marginBottom: 12, backgroundColor: C.gray },
  actCard: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
  },
  actBanner: { width: '100%', aspectRatio: 2.4, borderRadius: 12, marginBottom: 14, backgroundColor: C.gray },
  actHead: { flex: 1, marginLeft: 12, marginRight: 8 },
  actRepoLine: { color: C.text, fontSize: 15.5, lineHeight: 21, fontWeight: '700' },
  actSub: { color: C.muted, fontSize: 12.5, marginTop: 2 },
  actTag: {
    maxWidth: '30%',
    flexShrink: 0,
    borderWidth: 1,
    borderColor: '#4da3ff',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  actTagText: { color: '#4da3ff', fontSize: 12.5, fontWeight: '700' },
  actTitleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  actRelTitle: { color: C.text, fontSize: 15, lineHeight: 21, fontWeight: '600', flexShrink: 1 },
  actToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    marginTop: 12,
    paddingVertical: 4,
  },
  actToggleText: { color: C.soft, fontSize: 13.5, fontWeight: '600' },
  actNotes: { marginTop: 8, paddingTop: 12, borderTopWidth: 1, borderColor: C.gray },
  feedCard: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: 18,
    padding: 14,
    marginBottom: 10,
  },
  ownerAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: C.gray,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  ownerAvatarText: { color: C.soft, fontSize: 12, fontWeight: '800' },
  feedOwner: { color: C.muted, fontSize: 13, flexShrink: 1 },
  feedName: { color: C.text, fontSize: 18, fontWeight: '800', marginTop: 10 },
  feedDesc: { color: C.soft, fontSize: 14, lineHeight: 20, marginTop: 4 },
  topicRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  topic: {
    backgroundColor: C.gray,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  topicText: { color: C.soft, fontSize: 12 },
  feedBottom: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 },
  starBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.btn,
    ...GLASS,
    borderRadius: SQ,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  starBtnOn: { backgroundColor: C.btnHi },
  starFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: SQ, backgroundColor: C.btnHi },
  starBtnText: { color: C.text, fontSize: 12, fontWeight: '700' },
  repoStarBtn: { marginLeft: 8, minWidth: 120, justifyContent: 'center', flexShrink: 0 },
  repoOwnerLink: { color: '#4da3ff', fontSize: 14, fontWeight: '700', flexShrink: 1 },
  ownerAvatarImg: { width: 26, height: 26, borderRadius: 13, marginRight: 8, backgroundColor: C.gray },
  feedSearchNote: { color: C.muted, fontSize: 12.5, paddingHorizontal: 18, paddingVertical: 10 },
  searchRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, marginTop: 2 },
  filterSlot: { height: 58, marginVertical: -6, paddingVertical: 6, paddingLeft: 4, overflow: 'hidden', justifyContent: 'center' },
  filterBtn: {
    width: 46,
    height: 46,
    borderRadius: SQ,
    backgroundColor: C.btn,
    ...GLASS,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterDot: { position: 'absolute', top: 9, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: '#4ade80' },
  filterWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterLabel: { color: C.muted, fontSize: 13, fontWeight: '600', marginTop: 18, marginBottom: 10 },
  filterReset: { color: '#4da3ff', fontSize: 14, fontWeight: '700' },
  devRank: { color: C.dim, fontSize: 14, fontWeight: '800', width: 24 },
  devAvatar: { width: 44, height: 44, borderRadius: 22, marginRight: 12, backgroundColor: C.gray },
  devAvatarFallback: { alignItems: 'center', justifyContent: 'center' },
  devName: { color: C.text, fontSize: 16, fontWeight: '800' },
  tileIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.gray,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  tileDesc: { color: C.soft, fontSize: 13, lineHeight: 18, marginTop: 2 },
  exploreBack: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, paddingVertical: 12 },
  exploreBackText: { color: C.text, fontSize: 16, fontWeight: '800', flexShrink: 1 },
  ghAvatar: { backgroundColor: C.gray },
  ghAvatarFallback: { backgroundColor: C.gray, alignItems: 'center', justifyContent: 'center' },
  ghTitle: { flex: 1, color: '#4da3ff', fontSize: 17, fontWeight: '800', marginLeft: 10, marginRight: 10 },
  ghTitleOwner: { color: C.muted, fontWeight: '500' },
  actTitle: { flex: 1, color: C.text, fontSize: 15, lineHeight: 21, fontWeight: '700', marginLeft: 10 },
  actRepo: { color: '#4da3ff', fontWeight: '700' },
  relTitle: { color: C.text, fontSize: 14, fontWeight: '600', marginTop: 10 },
  ghTopic: { backgroundColor: '#10233d', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4 },
  ghTopicText: { color: '#4da3ff', fontSize: 12, fontWeight: '600' },
  ghMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14, marginTop: 12 },
  langDot: { width: 11, height: 11, borderRadius: 6 },
  builtRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  builtLabel: { color: C.muted, fontSize: 12, marginRight: 8 },
  builtAvatar: { marginRight: 4 },
  tileImgWrap: { overflow: 'hidden', backgroundColor: C.gray, alignItems: 'center', justifyContent: 'center' },
  tileImgWrapLight: { backgroundColor: '#eef1f4', padding: 6 },
  detailHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingBottom: 12 },
  ownerBio: { color: C.soft, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 10, paddingHorizontal: 12 },
  ownerMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  ownerMetaText: { color: C.muted, fontSize: 13, flexShrink: 1 },

  profileWrap: {
    flex: 1,
    backgroundColor: C.bg,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 44,
  },
  profileTop: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 16, paddingTop: 8 },
  profileHead: { alignItems: 'center', marginTop: 4, marginBottom: 22 },
  bigAvatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: C.gray,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigAvatarText: { color: C.text, fontSize: 40, fontWeight: '800' },
  bigAvatarImg: { width: 96, height: 96, borderRadius: 48 },
  errorBanner: { color: '#ff6b6b', fontSize: 13, textAlign: 'center', paddingHorizontal: 20, paddingVertical: 6 },
  profileName: { color: C.text, fontSize: 22, fontWeight: '800', marginTop: 12 },
  profileLogin: { color: C.muted, fontSize: 14, marginTop: 2 },
  statBoxes: { flexDirection: 'row', gap: 10, marginBottom: 22 },
  statBox: {
    flex: 1,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
  },
  statNum: { color: C.text, fontSize: 20, fontWeight: '800' },
  statLabel: { color: C.muted, fontSize: 12, marginTop: 2 },
  menuGroup: { backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.gray, overflow: 'hidden' },
  menuRow: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: 14, paddingVertical: 10, gap: 10 },
  menuLabel: { flex: 1, color: C.text, fontSize: 15 },
  menuDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#ef4444' },

  repoWrap: {
    flex: 1,
    backgroundColor: C.bg,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 44,
  },
  repoHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  repoOver: { color: C.muted, fontSize: 12 },
  repoTitle: { color: C.text, fontSize: 19, fontWeight: '800' },
  repoBody: { padding: 16, paddingBottom: 48 },
  repoInfo: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: 18,
    padding: 16,
    marginBottom: 16,
  },
  repoVis: { color: C.soft, fontSize: 13, fontWeight: '600', marginLeft: 6 },
  repoDesc: { color: C.soft, fontSize: 14, lineHeight: 20, marginTop: 10 },
  repoStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 14 },
  repoStat: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  repoStatText: { color: C.text, fontSize: 13, fontWeight: '600' },
  repoNote: { color: C.muted, fontSize: 13, textAlign: 'center', paddingVertical: 14 },
  fileList: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: 18,
    overflow: 'hidden',
  },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderColor: C.gray,
  },
  fileName: { flex: 1, color: C.text, fontSize: 14 },
  filesHead: { marginBottom: 8 },
  relPair: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  relHalf: { flex: 1, minWidth: 0, marginBottom: 0, paddingHorizontal: 10, gap: 6 },
  fileBox: { backgroundColor: C.card, borderRadius: 14, padding: 14 },
  fileText: { color: C.soft, fontSize: 12.5, lineHeight: 18, fontFamily: MONO },
  readmeBox: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: 18,
    padding: 16,
    marginTop: 16,
  },
  readmeHead: { color: C.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1, marginBottom: 10 },
  readmeTop: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  readmePreview: { overflow: 'hidden' },
  ghBox: { backgroundColor: C.card, borderWidth: 1, borderColor: C.gray, borderRadius: 18, overflow: 'hidden', marginTop: 16 },
  ghHead: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 16,
    backgroundColor: C.card, borderBottomWidth: 1, borderColor: C.gray,
  },
  ghHeadText: { flex: 1, color: C.text, fontSize: 15, fontWeight: '800' },
  readmeMore: { color: '#4da3ff', fontSize: 13, fontWeight: '700', textAlign: 'center', marginTop: 12 },
  miniBtn: { width: 32, height: 32, borderRadius: SQ, backgroundColor: C.gray, alignItems: 'center', justifyContent: 'center' },
  repoAvatar: { width: 22, height: 22, borderRadius: 11, marginRight: 8, backgroundColor: C.gray },
  fileImgBox: { backgroundColor: C.card, borderRadius: 14, padding: 8, overflow: 'hidden' },
  segRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  seg: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: SQ, backgroundColor: C.gray },
  segOn: { backgroundColor: C.btnHi, ...GLASS },
  segText: { color: C.text, fontSize: 13, fontWeight: '700' },
  editLabel: { color: C.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1, marginBottom: 6, marginTop: 4 },
  commitInput: {
    backgroundColor: C.card, borderWidth: 1, borderColor: C.gray, borderRadius: 12,
    color: C.text, fontSize: 14, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 12,
  },
  editInput: {
    backgroundColor: C.card, borderWidth: 1, borderColor: C.gray, borderRadius: 14,
    color: C.text, fontFamily: MONO, fontSize: 12.5, lineHeight: 18, padding: 12, minHeight: 320,
  },
  addMenuWrap: { position: 'absolute', minWidth: 250, gap: 10 },
  addMenu: {
    backgroundColor: '#161616',
    borderWidth: 1,
    borderColor: C.grayHi,
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 10,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
  addMenuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderColor: C.gray,
  },
  addMenuSep: { borderTopWidth: 6, borderTopColor: '#0b0b0b' },
  addMenuText: { color: C.text, fontSize: 15, fontWeight: '600' },
  cmpPathRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 6,
  },
  cmpPathPrefix: { color: C.muted, fontSize: 14, maxWidth: '55%' },
  cmpPathInput: { flex: 1, color: C.text, fontSize: 14, paddingVertical: 11 },
  cmpHint: { color: C.muted, fontSize: 12.5, lineHeight: 17, marginBottom: 6 },
  cmpDrop: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 28,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: C.grayHi,
    backgroundColor: C.card,
    marginBottom: 12,
  },
  cmpDropText: { color: C.text, fontSize: 15, fontWeight: '700' },
  cmpPickRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  cmpPickBtn: { flex: 1, marginBottom: 0, paddingVertical: 22 },
  cmpThumb: { width: 36, height: 36, borderRadius: 8, backgroundColor: C.grayHi },
  cmpDropHint: { color: C.muted, fontSize: 12.5, textAlign: 'center' },
  cmpFile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderColor: C.gray,
  },
  cmpCommit: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: 18,
    padding: 14,
    marginTop: 16,
  },
  cmpCommitTitle: { color: C.text, fontSize: 15, fontWeight: '800', marginBottom: 12 },
  cmpBranch: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 14 },
  cmpBranchText: { color: C.soft, fontSize: 13, flex: 1 },
  cmpChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  cmpLabelRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14 },
  cmpLink: { paddingVertical: 4, paddingHorizontal: 4 },
  cmpLinkText: { color: '#4da3ff', fontSize: 13, fontWeight: '700' },
  cmpGreen: { backgroundColor: '#238636', borderRadius: SQ, padding: 14, alignItems: 'center' },
  cmpGreenText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  cmpGhost: { backgroundColor: C.gray, borderRadius: SQ, padding: 14, alignItems: 'center', marginTop: 10 },
  cmpGhostText: { color: C.text, fontWeight: '700', fontSize: 15 },
  cmpDanger: { borderWidth: 1, borderColor: '#7a2a2a', borderRadius: SQ, padding: 14, alignItems: 'center', marginTop: 10 },
  cmpDangerText: { color: '#ff6b6b', fontWeight: '700', fontSize: 15 },
  mdTabRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  mdToolbar: { marginTop: 8, flexGrow: 0 },
  mdTool: { minWidth: 38, height: 36, paddingHorizontal: 8, borderRadius: SQ, backgroundColor: C.gray, alignItems: 'center', justifyContent: 'center' },
  mdToolText: { color: C.text, fontSize: 15 },
  relEditBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C.gray, borderRadius: SQ, paddingVertical: 10, marginBottom: 12 },
  relEditText: { color: C.text, fontSize: 14, fontWeight: '700' },

  mdRoot: { width: '100%', overflow: 'hidden' },
  ghMd: { backgroundColor: '#101010', padding: 16 },
  mdMarker: { width: 32, alignItems: 'flex-end', paddingRight: 8 },
  mdAlert: { borderLeftWidth: 4, paddingVertical: 8, paddingLeft: 16, marginBottom: 16 },
  mdAlertTitle: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  mdAlertTitleText: { fontSize: 16, fontWeight: '500' },
  mdH: { color: '#f0f6fc', fontWeight: '600' },
  mdHWrap: { marginTop: 24, marginBottom: 16 },
  mdHBorder: { borderBottomWidth: 1, borderColor: 'rgba(61,68,77,0.7)' },
  mdP: { color: '#f0f6fc', fontSize: 16, lineHeight: 24 },
  mdBlock: { marginBottom: 16 },
  mdCell: { fontSize: 16, lineHeight: 24 },
  mdQuoteText: { color: '#9198a1' },
  mdTrAlt: { backgroundColor: '#151b23' },
  mdBold: { fontWeight: '600' },
  mdItal: { fontStyle: 'italic' },
  mdStrike: { textDecorationLine: 'line-through' },
  mdInlineCode: { fontFamily: MONO, backgroundColor: '#656c7633', fontSize: 13.6 },
  mdLink: { color: '#4493f8' },
  mdBullet: { flexDirection: 'row', marginVertical: 2 },
  mdCode: { backgroundColor: '#151b23', borderRadius: 6, marginBottom: 16 },
  mdCodeText: { color: '#f0f6fc', fontFamily: MONO, fontSize: 13.6, lineHeight: 20 },
  mdQuote: { borderLeftWidth: 4, borderColor: '#3d444d', paddingLeft: 16, marginBottom: 16 },
  mdHr: { height: 4, backgroundColor: '#3d444d', marginVertical: 24 },
  mdTableWrap: { borderWidth: 1, borderColor: '#3d444d' },
  mdTr: { flexDirection: 'row', borderBottomWidth: 1, borderColor: '#3d444d' },
  mdTrHead: { backgroundColor: '#101010' },
  mdTd: { paddingVertical: 6, paddingHorizontal: 13, borderRightWidth: 1, borderColor: '#3d444d' },
  mdImgRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginVertical: 2, width: '100%' },
  mdImgLoad: { width: 64, height: 40, alignItems: 'center', justifyContent: 'center' },
  mdImgFail: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4, paddingHorizontal: 8,
    backgroundColor: C.gray, borderRadius: 8, maxWidth: '100%',
  },
  mdImgFailText: { color: C.muted, fontSize: 12, flexShrink: 1 },
  mdBadge: { backgroundColor: C.gray, borderRadius: 6, paddingVertical: 3, paddingHorizontal: 8, maxWidth: '100%' },
  mdBadgeText: { color: C.soft, fontSize: 11, fontWeight: '700' },
  mdDetails: { marginBottom: 16 },
  mdSummary: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 2 },
  mdSummaryText: { color: '#f0f6fc', fontSize: 16, flex: 1 },

  relBox: { backgroundColor: C.card, borderWidth: 1, borderColor: C.gray, borderRadius: 18, overflow: 'hidden', marginBottom: 16 },
  relHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 14 },
  relTitle: { color: C.text, fontSize: 15, fontWeight: '800' },
  relCount: { backgroundColor: C.gray, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 1 },
  relCountText: { color: C.soft, fontSize: 12, fontWeight: '700' },
  relItem: { borderTopWidth: 1, borderColor: C.gray, padding: 14 },
  relName: { color: C.text, fontSize: 16, fontWeight: '800', flexShrink: 1, marginRight: 8 },
  relBadge: { borderWidth: 1, borderColor: C.muted, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 1, marginRight: 6 },
  relBadgeText: { color: C.muted, fontSize: 11, fontWeight: '700' },
  relMeta: { color: C.muted, fontSize: 12.5, marginTop: 6 },
  relNotesBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, alignSelf: 'flex-start' },
  relNotesText: { color: C.soft, fontSize: 13, fontWeight: '700' },
  relNotes: { marginTop: 8, padding: 12, backgroundColor: C.bg, borderRadius: 12 },
  relFiles: { color: C.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1, marginTop: 14, marginBottom: 6 },
  relAssets: { borderWidth: 1, borderColor: C.gray, borderRadius: 12, overflow: 'hidden' },
  relAsset: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 12, borderBottomWidth: 1, borderColor: C.gray },
  relAssetName: { flex: 1, color: C.text, fontSize: 14, fontWeight: '600' },
  relAssetSize: { color: C.muted, fontSize: 11.5, maxWidth: 130 },
  relRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14 },
  relRowTop: { borderTopWidth: 1, borderColor: C.gray },
  relMetaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  relDl: { flexDirection: 'row', alignItems: 'center', gap: 3, marginLeft: 10 },
  relDlText: { color: C.muted, fontSize: 12.5, fontWeight: '600' },
  relOpenBody: { borderTopWidth: 1, borderColor: C.gray },
  trNote: { color: C.dim, fontSize: 12, marginBottom: 8 },
  relNameRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  relOthers: { color: C.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1, marginBottom: 8, marginLeft: 4 },
  relMore: { padding: 14, alignItems: 'center', borderTopWidth: 1, borderColor: C.gray },
  relMoreText: { color: '#4da3ff', fontSize: 13, fontWeight: '700' },

  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)' },
  sheet: {
    backgroundColor: C.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 32,
    borderTopWidth: 1,
    borderColor: C.gray,
  },
  grabberWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 5 },
  grabber: { width: 40, height: 4, borderRadius: 2, backgroundColor: C.grayHi },
  sheetHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: C.grayHi,
    marginBottom: 16,
  },
  sheetOverline: { color: C.muted, fontSize: 14, flex: 1, marginLeft: 8 },
  sheetTitle: { color: C.text, fontSize: 18, fontWeight: '700', marginTop: 14 },
  sheetBody: { color: C.soft, fontSize: 14, lineHeight: 20, marginTop: 8 },
  sheetMeta: { color: C.muted, fontSize: 13, marginTop: 10 },
  alertBack: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  alertCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: C.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.gray,
    padding: 20,
  },
  alertTitle: { color: C.text, fontSize: 18, fontWeight: '700' },
  alertBody: { color: C.soft, fontSize: 14, lineHeight: 20, marginTop: 8 },
  alertBtns: { gap: 10, marginTop: 20 },
  alertBtn: { borderRadius: SQ, paddingVertical: 13, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  alertBtnText: { color: C.text, fontWeight: '700', fontSize: 15 },
  primaryBtn: {
    backgroundColor: C.btn,
    ...GLASS,
    borderRadius: SQ,
    padding: 14,
    alignItems: 'center',
    marginTop: 20,
  },
  primaryBtnText: { color: C.text, fontWeight: '700', fontSize: 15 },
  sheetList: { maxHeight: 340, marginTop: 8 },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderColor: C.gray,
  },
  listRowTitle: { color: C.text, fontSize: 15, fontWeight: '600' },
  listRowSub: { color: C.muted, fontSize: 12.5, marginTop: 2 },
  formInput: {
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: C.text,
    fontSize: 15,
    marginTop: 12,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  switchLabel: { color: C.text, fontSize: 15 },
  formError: { color: '#ff6b6b', fontSize: 13, marginTop: 10 },
  secondaryBtn: { padding: 14, alignItems: 'center', marginTop: 4 },
  secondaryBtnText: { color: C.muted, fontSize: 14 },

  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  sectionTitle: { color: C.text, fontSize: 18, fontWeight: '800' },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: C.btn,
    ...GLASS,
    borderRadius: SQ,
    paddingLeft: 12,
    paddingRight: 8,
    paddingVertical: 6,
  },
  linkBtnText: { color: C.text, fontSize: 12, fontWeight: '700' },
  saveBtn: {
    backgroundColor: C.btn,
    ...GLASS,
    borderRadius: SQ,
    paddingHorizontal: 16,
    height: 36,
    minWidth: 76,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { color: '#4ade80', fontSize: 15, lineHeight: 18, fontWeight: '700', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  topicPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(56,139,253,0.15)',
    borderRadius: SQ,
    paddingHorizontal: 11,
    paddingVertical: 6,
    maxWidth: '100%',
  },
  topicPillText: { color: '#79b8ff', fontSize: 13, fontWeight: '600', flexShrink: 1 },
  topicAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: C.btn,
    ...GLASS,
    borderRadius: SQ,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },

  navWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: Platform.OS === 'ios' ? 30 : 22,
    alignItems: 'center',
  },
  capsule: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#000',
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: 40,
    padding: 6,
    gap: 4,
  },
  navPill: {
    position: 'absolute',
    top: NAV_PADDING,
    height: NAV_H,
    borderRadius: NAV_H,
    backgroundColor: 'rgb(87,87,87)',
    overflow: 'hidden',
  },
  navItem: {
    height: NAV_H,
    borderRadius: NAV_H / 2,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: NAV_PAD,
  },
  navIconBox: { width: NAV_ICON, height: NAV_ICON },
  navIconLayer: { position: 'absolute', left: 0, top: 0 },
  navLabel: { color: C.text, fontSize: 13, fontWeight: '700', marginLeft: 8 },
  navBadge: {
    position: 'absolute',
    top: -6,
    right: -9,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: C.soft,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  navBadgeText: { color: '#000', fontSize: 10, fontWeight: '800' },

  thTitle: { color: C.text, fontSize: 22, fontWeight: '800', lineHeight: 28 },
  thSubRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 10, marginBottom: 14 },
  thBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4 },
  thBadgeText: { color: '#000', fontSize: 12.5, fontWeight: '800' },
  thSub: { color: C.muted, fontSize: 13 },
  thBox: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.card, borderWidth: 1, borderColor: C.gray, borderRadius: 14, padding: 12, marginBottom: 10 },
  thBoxText: { color: C.soft, fontSize: 13.5, lineHeight: 19 },
  thBranchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  thBranch: { color: '#4da3ff', fontFamily: MONO, fontSize: 12.5, backgroundColor: C.gray, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, overflow: 'hidden', flexShrink: 1 },
  thLabels: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  thLabel: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 3 },
  thLabelDot: { width: 9, height: 9, borderRadius: 5, marginRight: 6 },
  thLabelText: { color: C.text, fontSize: 12.5, fontWeight: '600' },
  thAssignee: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.gray, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 },
  thMetaBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', backgroundColor: C.gray, borderRadius: SQ, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 12 },
  thMetaBtnText: { color: C.text, fontSize: 13, fontWeight: '700' },
  thGhost: { backgroundColor: C.gray, borderRadius: SQ, paddingVertical: 10, paddingHorizontal: 16, alignItems: 'center' },
  thGhostText: { color: C.text, fontSize: 14, fontWeight: '700' },
  thCard: { backgroundColor: C.card, borderWidth: 1, borderColor: C.gray, borderRadius: 16, marginBottom: 12, overflow: 'hidden' },
  thCardHead: { flexDirection: 'row', alignItems: 'center', padding: 12, paddingBottom: 8 },
  thLogin: { color: C.text, fontSize: 14, fontWeight: '800' },
  thHeadline: { color: C.muted, fontSize: 13, fontWeight: '500' },
  thMeta: { color: C.muted, fontSize: 12, marginTop: 1 },
  thTag: { borderWidth: 1, borderColor: C.grayHi, borderRadius: 10, paddingHorizontal: 7, paddingVertical: 1, marginRight: 8 },
  thTagText: { color: C.muted, fontSize: 11, fontWeight: '700' },
  thBody: { paddingHorizontal: 12, paddingBottom: 12 },
  thEmpty: { color: C.dim, fontSize: 13.5, fontStyle: 'italic' },
  thPath: { backgroundColor: C.gray, paddingHorizontal: 12, paddingVertical: 6 },
  thPathText: { color: C.soft, fontFamily: MONO, fontSize: 12 },
  thHunk: { backgroundColor: C.bg, marginBottom: 8 },
  thBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderColor: C.gray, backgroundColor: C.bg },
  thReply: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.gray, borderRadius: SQ, paddingHorizontal: 16, paddingVertical: 12 },
  thReplyText: { color: C.muted, fontSize: 14.5 },
  evRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 4, marginBottom: 4 },
  evDot: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  evText: { flex: 1, color: C.soft, fontSize: 13, lineHeight: 18 },
  evBold: { color: C.text, fontWeight: '800' },
  evTime: { color: C.dim, fontSize: 11.5 },
  rxWrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingBottom: 12 },
  rxPill: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.gray, borderRadius: SQ, borderWidth: 1, borderColor: C.gray, paddingHorizontal: 9, paddingVertical: 4 },
  rxPillOn: { borderColor: '#4da3ff' },
  rxEmoji: { fontSize: 14 },
  rxCount: { color: C.soft, fontSize: 12.5, fontWeight: '700' },
  rxAdd: { width: 30, height: 28, borderRadius: SQ, backgroundColor: C.gray, alignItems: 'center', justifyContent: 'center' },
  rxPick: { width: 34, height: 30, borderRadius: SQ, backgroundColor: C.grayHi, alignItems: 'center', justifyContent: 'center' },
  diffLine: { color: C.soft, fontFamily: MONO, fontSize: 11.5, lineHeight: 16, paddingHorizontal: 8 },
  diffAdd: { backgroundColor: '#12301b', color: '#9be9a8' },
  diffDel: { backgroundColor: '#3a1518', color: '#ffb3b8' },
  diffHunk: { backgroundColor: '#0f2236', color: '#79b8ff' },
  diffStatAdd: { color: '#4ade80', fontSize: 12, fontWeight: '700' },
  diffStatDel: { color: '#ff6b6b', fontSize: 12, fontWeight: '700' },
});