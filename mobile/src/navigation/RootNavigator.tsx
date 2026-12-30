import React from "react";
import * as Linking from "expo-linking";
import {
  DarkTheme,
  DefaultTheme,
  LinkingOptions,
  NavigationContainer,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";

import { useTheme } from "../theme/ThemeContext";
import type { RootStackParamList, TabParamList } from "./types";
import { TabBar } from "./TabBar";

import WelcomeScreen from "../screens/WelcomeScreen";
import SignInScreen from "../screens/SignInScreen";
import HomeScreen from "../screens/HomeScreen";
import LearnScreen from "../screens/LearnScreen";
import CommunityScreen from "../screens/CommunityScreen";
import EventsScreen from "../screens/EventsScreen";
import ProfileScreen from "../screens/ProfileScreen";
import EventDetailScreen from "../screens/EventDetailScreen";
import ChapterScreen from "../screens/ChapterScreen";
import ChapterChatScreen from "../screens/ChapterChatScreen";
import SermonPlayerScreen from "../screens/SermonPlayerScreen";
import SearchScreen from "../screens/SearchScreen";
import NotificationsScreen from "../screens/NotificationsScreen";
import NotificationSettingsScreen from "../screens/NotificationSettingsScreen";
import SermonLibraryScreen from "../screens/SermonLibraryScreen";
import CoursesScreen from "../screens/CoursesScreen";
import CourseDetailScreen from "../screens/CourseDetailScreen";
import LessonScreen from "../screens/LessonScreen";
import QuizScreen from "../screens/QuizScreen";
import CourseCompleteScreen from "../screens/CourseCompleteScreen";
import {
  CertificateScreen,
  CertificatesScreen,
  VerifyCertificateScreen,
} from "../screens/CertificateScreens";
import FindChapterScreen from "../screens/FindChapterScreen";
import {
  DepartmentDetailScreen,
  DepartmentsScreen,
} from "../screens/DepartmentScreens";
import {
  GroupDetailScreen,
  InterestGroupsScreen,
} from "../screens/GroupScreens";
import {
  AccountScreen,
  ChangePasswordScreen,
  DownloadsScreen,
  EditProfileScreen,
  LanguageScreen,
  LocationSettingsScreen,
  MyActivityScreen,
  PrivacyScreen,
} from "../screens/ProfileSettingsScreens";
import {
  AboutScreen,
  AnthemScreen,
  LeadershipScreen,
  MissionValuesScreen,
} from "../screens/AboutScreens";
import DonateScreen, { DonateTab } from "../screens/DonateScreen";
import { SuspendedScreen } from "../screens/SystemScreens";
import SignUpScreen from "../screens/SignUpScreen";
import {
  ForgotPasswordScreen,
  TwoStepScreen,
  VerifyEmailScreen,
} from "../screens/AuthStepScreens";
import OnboardingScreen from "../screens/OnboardingScreen";
import PersonScreen from "../screens/PersonScreen";
import PaymentResultScreen from "../screens/PaymentResultScreen";
import SecurityScreen from "../screens/SecurityScreen";
import { PostScreen, PostsScreen } from "../screens/PostScreens";
import { membersOnly } from "../components/GuestLock";
import { AccountGateProvider } from "../components/AccountGate";
import { useAuth } from "../lib/auth";
import { navigationRef } from "../lib/nav";
import { registerPush } from "../lib/push";
import { openNotification } from "../lib/notificationLinks";
import { useLastNotificationResponse } from "../lib/useLastNotificationResponse";
import { ActivityIndicator, View } from "react-native";
import { brand } from "../theme/palette";

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

function Tabs() {
  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <TabBar {...props} />}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Learn" component={LearnScreen} />
      <Tab.Screen name="Community" component={CommunityScreen} />
      <Tab.Screen name="Events" component={EventsScreen} />
      <Tab.Screen name="Donate" component={DonateTab} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

/** Deep links: certificate checks from QR codes, and coming back from Paystack. */
const linking: LinkingOptions<RootStackParamList> = {
  prefixes: [Linking.createURL("/"), "cyc://", "https://cyc.org"],
  config: {
    screens: {
      VerifyCertificate: "verify",
      PaymentResult: "payment-complete",
      EventDetail: "event/:eventId",
      CourseDetail: "course/:courseId",
      SermonPlayer: "sermon/:sermonId",
      ChapterChat: "chat/:chatId",
      Chapter: "chapter/:chapterId",
      Person: "person/:userId",
    },
  },
};

const LockedPosts = membersOnly(PostsScreen, {
  title: "Posts",
  heading: "Join the conversation",
  text: "Create a free account to read updates from CYC International, your chapter and your department, and to comment.",
  icon: "newspaper-outline",
});
const LockedPost = membersOnly(PostScreen, {
  title: "Post",
  heading: "Join the conversation",
  text: "Create a free account to read posts and comment.",
  icon: "newspaper-outline",
});
const LockedNotifications = membersOnly(NotificationsScreen, {
  title: "Notifications",
  text: "Create a free account to get news from your chapter, event reminders and replies to your messages.",
  icon: "notifications-outline",
});
const LockedNotificationSettings = membersOnly(NotificationSettingsScreen, {
  title: "Notification settings",
  text: "Notification settings are for members. Create a free account to choose what you hear about.",
  icon: "notifications-outline",
});
const LockedPerson = membersOnly(PersonScreen, {
  title: "Profile",
  text: "Member profiles are for CYC members. Create a free account to see who's in your chapter and message them.",
  icon: "person-outline",
});
const LockedLesson = membersOnly(LessonScreen, {
  title: "Lesson",
  text: "Create a free account to take this course. Your progress is saved as you go, and you earn a certificate at the end.",
  icon: "book-outline",
});
const LockedQuiz = membersOnly(QuizScreen, {
  title: "Quiz",
  text: "Create a free account to take quizzes and keep your scores.",
  icon: "help-circle-outline",
});
const LockedCourseComplete = membersOnly(CourseCompleteScreen, {
  title: "Course complete",
  text: "Create a free account to finish courses and earn certificates.",
  icon: "ribbon-outline",
});
const LockedCertificates = membersOnly(CertificatesScreen, {
  title: "Certificates",
  text: "Certificates are earned by finishing courses. Create a free account to start one.",
  icon: "ribbon-outline",
});
const LockedCertificate = membersOnly(CertificateScreen, {
  title: "Certificate",
  text: "Certificates are earned by finishing courses. Create a free account to start one.",
  icon: "ribbon-outline",
});
const LockedEditProfile = membersOnly(EditProfileScreen, {
  title: "Edit profile",
  text: "Create a free account to set up your profile.",
  icon: "person-outline",
});
const LockedMyActivity = membersOnly(MyActivityScreen, {
  title: "My activity",
  text: "Your courses, quiz results, saved sermons and events show here once you have an account.",
  icon: "pulse-outline",
});
const LockedChangePassword = membersOnly(ChangePasswordScreen, {
  title: "Password",
  text: "Create a free account first.",
  icon: "lock-closed-outline",
});
const LockedSecurity = membersOnly(SecurityScreen, {
  title: "Sign-in & security",
  text: "Create a free account first.",
  icon: "shield-checkmark-outline",
});
const LockedLocationSettings = membersOnly(LocationSettingsScreen, {
  title: "Location",
  text: "Create a free account to save your area and see chapters near you.",
  icon: "location-outline",
});
const LockedAccount = membersOnly(AccountScreen, {
  title: "Account",
  text: "Create a free account, or sign in to manage yours.",
  icon: "person-circle-outline",
});
const LockedChapterChat = membersOnly(ChapterChatScreen, {
  title: "Chats",
  heading: "Chat with CYC members",
  text: "Create a free account to join your country group, CYC International and message other members.",
  icon: "chatbubbles-outline",
});
const LockedPaymentResult = membersOnly(PaymentResultScreen, {
  title: "Payment",
  text: "Sign in to see your payments.",
  icon: "card-outline",
});
export default function RootNavigator() {
  const { p, isDark } = useTheme();
  const { status, ready, suspended } = useAuth();
  const signedIn = status === "signedIn";
  const guest = status === "guest";
  const inApp = (signedIn && ready) || guest;

  React.useEffect(() => {
    if (signedIn && ready) registerPush().catch(() => undefined);
  }, [signedIn, ready]);

  // Tapping a push notification opens what it's about.
  const response = useLastNotificationResponse();
  const handled = React.useRef<string | null>(null);
  React.useEffect(() => {
    const id = response?.notification.request.identifier;
    if (!response || !id || handled.current === id || !inApp) return;
    handled.current = id;
    const data = (response.notification.request.content.data ?? {}) as Record<
      string,
      unknown
    >;
    setTimeout(() => openNotification(data), 300);
  }, [response, inApp]);

  const base = isDark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: p.bg,
      card: p.bg,
      text: p.text,
      border: p.border,
      primary: p.primary,
    },
  };

  if (status === "loading") {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: brand.red,
        }}
      >
        <ActivityIndicator color="#FFFFFF" />
      </View>
    );
  }
  if (suspended) return <SuspendedScreen />;

  return (
    <NavigationContainer ref={navigationRef} theme={navTheme} linking={linking}>
      <AccountGateProvider>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          {!signedIn && !guest ? (
            <Stack.Group>
              <Stack.Screen name="Welcome" component={WelcomeScreen} />
              <Stack.Screen name="SignIn" component={SignInScreen} />
              <Stack.Screen name="SignUp" component={SignUpScreen} />
              <Stack.Screen
                name="ForgotPassword"
                component={ForgotPasswordScreen}
              />
              <Stack.Screen name="VerifyEmail" component={VerifyEmailScreen} />
              <Stack.Screen name="TwoStep" component={TwoStepScreen} />
            </Stack.Group>
          ) : null}

          {signedIn && !ready ? (
            <Stack.Screen name="Onboarding" component={OnboardingScreen} />
          ) : null}

          {inApp ? (
            <Stack.Group>
              <Stack.Screen name="Tabs" component={Tabs} />
              <Stack.Screen name="EventDetail" component={EventDetailScreen} />
              <Stack.Screen name="Chapter" component={ChapterScreen} />
              <Stack.Screen name="ChapterChat" component={LockedChapterChat} />
              <Stack.Screen
                name="SermonPlayer"
                component={SermonPlayerScreen}
                options={{
                  presentation: "modal",
                  animation: "slide_from_bottom",
                }}
              />
              <Stack.Screen
                name="Search"
                component={SearchScreen}
                options={{ animation: "fade" }}
              />
              <Stack.Screen
                name="Notifications"
                component={LockedNotifications}
              />
              <Stack.Screen
                name="NotificationSettings"
                component={LockedNotificationSettings}
              />
              <Stack.Screen
                name="SermonLibrary"
                component={SermonLibraryScreen}
              />
              <Stack.Screen name="Courses" component={CoursesScreen} />
              <Stack.Screen
                name="CourseDetail"
                component={CourseDetailScreen}
              />
              <Stack.Screen name="Lesson" component={LockedLesson} />
              <Stack.Screen
                name="Quiz"
                component={LockedQuiz}
                options={{ gestureEnabled: false }}
              />
              <Stack.Screen
                name="CourseComplete"
                component={LockedCourseComplete}
                options={{ animation: "fade" }}
              />
              <Stack.Screen
                name="Certificates"
                component={LockedCertificates}
              />
              <Stack.Screen name="Certificate" component={LockedCertificate} />
              <Stack.Screen name="FindChapter" component={FindChapterScreen} />
              <Stack.Screen name="Departments" component={DepartmentsScreen} />
              <Stack.Screen
                name="DepartmentDetail"
                component={DepartmentDetailScreen}
              />
              <Stack.Screen name="Posts" component={LockedPosts} />
              <Stack.Screen name="Post" component={LockedPost} />
              <Stack.Screen
                name="InterestGroups"
                component={InterestGroupsScreen}
              />
              <Stack.Screen name="GroupDetail" component={GroupDetailScreen} />
              <Stack.Screen name="Person" component={LockedPerson} />
              <Stack.Screen name="EditProfile" component={LockedEditProfile} />
              <Stack.Screen name="MyActivity" component={LockedMyActivity} />
              <Stack.Screen name="Language" component={LanguageScreen} />
              <Stack.Screen name="Privacy" component={PrivacyScreen} />
              <Stack.Screen
                name="ChangePassword"
                component={LockedChangePassword}
              />
              <Stack.Screen name="Security" component={LockedSecurity} />
              <Stack.Screen
                name="LocationSettings"
                component={LockedLocationSettings}
              />
              <Stack.Screen name="Downloads" component={DownloadsScreen} />
              <Stack.Screen name="Account" component={LockedAccount} />
              <Stack.Screen name="About" component={AboutScreen} />
              <Stack.Screen
                name="MissionValues"
                component={MissionValuesScreen}
              />
              <Stack.Screen name="Leadership" component={LeadershipScreen} />
              <Stack.Screen name="Anthem" component={AnthemScreen} />
              <Stack.Screen name="Donate" component={DonateScreen} />
              <Stack.Screen
                name="PaymentResult"
                component={LockedPaymentResult}
              />
            </Stack.Group>
          ) : null}

          {/* Anyone can check a certificate, signed in or not. */}
          <Stack.Screen
            name="VerifyCertificate"
            component={VerifyCertificateScreen}
          />
        </Stack.Navigator>
      </AccountGateProvider>
    </NavigationContainer>
  );
}
