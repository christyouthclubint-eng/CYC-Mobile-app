import type { NavigatorScreenParams } from '@react-navigation/native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';

export type TabParamList = {
  Home: undefined;
  Learn: undefined;
  Community: undefined;
  Events: undefined;
  Donate: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  // signing in
  Welcome: undefined;
  SignIn: undefined;
  SignUp: undefined;
  ForgotPassword: undefined;
  VerifyEmail: { email: string };
  TwoStep: { token: string; setup?: boolean };
  Onboarding: undefined;

  Tabs: NavigatorScreenParams<TabParamList> | undefined;

  // events & chapter
  EventDetail: { eventId: string };
  Chapter: { chapterId?: string } | undefined;
  /** A group chat or one-to-one chat. Leave out to open your country group. */
  ChapterChat: { chatId?: string } | undefined;
  FindChapter: undefined;
  Departments: undefined;
  DepartmentDetail: { deptId: string };
  Posts: { scope: 'platform' | 'chapter' | 'department'; id?: string; title: string };
  Post: { postId: string; title?: string };
  InterestGroups: undefined;
  GroupDetail: { groupId: string };
  Person: { userId: string };

  // search & notifications
  Search: { query?: string } | undefined;
  Notifications: undefined;
  NotificationSettings: undefined;

  // learn
  SermonPlayer: { sermonId: string };
  SermonLibrary: undefined;
  Courses: undefined;
  CourseDetail: { courseId: string };
  Lesson: { courseId: string; lessonId: string };
  Quiz: { courseId: string; quizId: string };
  CourseComplete: { courseId: string };
  Certificates: undefined;
  /** By course id. */
  Certificate: { certId: string };
  VerifyCertificate: { number?: string } | undefined;

  // profile & settings
  EditProfile: undefined;
  MyActivity: undefined;
  Language: undefined;
  Privacy: undefined;
  ChangePassword: { mode?: 'set' } | undefined;
  Security: undefined;
  LocationSettings: undefined;
  Downloads: undefined;
  Account: undefined;

  // about CYC
  About: undefined;
  MissionValues: undefined;
  Leadership: undefined;
  Anthem: undefined;
  Donate: undefined;
  PaymentResult: { reference: string };
};

export type RootNav = NativeStackNavigationProp<RootStackParamList>;
export type ScreenProps<T extends keyof RootStackParamList> = NativeStackScreenProps<RootStackParamList, T>;

/** Typed navigation hook for every screen. */
export function useNav() {
  return useNavigation<RootNav>();
}
