import type { AppLanguage } from '../../types/profile';

export const UI_LABELS: Record<
  AppLanguage,
  {
    navPreview: string;
    navSubjects: string;
    navSchedule: string;
    navCalendar: string;
    navTasks: string;
    navArchive: string;
    navStudy: string;
    navCor: string;
    navPeriod: string;
    navProfile: string;
    navSettings: string;
    signOut: string;
  }
> = {
  en: {
    navPreview: 'Academic Preview',
    navSubjects: 'My Subjects',
    navSchedule: 'My Schedule',
    navCalendar: 'Academic Calendar',
    navTasks: 'Tasks & Assignments',
    navArchive: 'Academic Archive',
    navStudy: 'Study Assistant',
    navCor: 'COR Processing',
    navPeriod: 'Period Setup',
    navProfile: 'My Profile',
    navSettings: 'Settings',
    signOut: 'Sign out',
  },
  'tl-en': {
    navPreview: 'Academic Preview',
    navSubjects: 'Mga Subject Ko',
    navSchedule: 'Schedule Ko',
    navCalendar: 'Academic Calendar',
    navTasks: 'Tasks at Gawain',
    navArchive: 'Academic Archive',
    navStudy: 'Study Assistant',
    navCor: 'COR Processing',
    navPeriod: 'Period Setup',
    navProfile: 'Profile Ko',
    navSettings: 'Settings',
    signOut: 'Mag-sign out',
  },
};
