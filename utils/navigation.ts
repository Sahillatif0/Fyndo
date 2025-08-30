import { CommonActions } from '@react-navigation/native';
import { TabParamList } from '../types/navigation';

export const navigateToTab = (navigation: any, tabName: keyof TabParamList) => {
  const tabIndexMap = {
    'Home': 0,
    'My Items': 1,
    'Scan': 2,
    'Profile': 3,
  };

  navigation.dispatch(
    CommonActions.reset({
      index: 0,
      routes: [
        {
          name: 'Main',
          state: {
            routes: [
              { name: 'Home' },
              { name: 'My Items' },
              { name: 'Scan' },
              { name: 'Profile' },
            ],
            index: tabIndexMap[tabName],
          },
        },
      ],
    })
  );
};

export const goBackToTab = (navigation: any, tabName: keyof TabParamList) => {
  navigation.goBack();
  // Optionally navigate to specific tab after going back
  setTimeout(() => {
    navigateToTab(navigation, tabName);
  }, 100);
};
