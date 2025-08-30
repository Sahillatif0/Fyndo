import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Text, View } from 'react-native';

// Placeholder component for demonstration
const PlaceholderScreen = ({ route }: any) => (
  <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
    <Text>This is a placeholder for {route.name}</Text>
  </View>
);

const Stack = createNativeStackNavigator();

export function StackNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="Placeholder" component={PlaceholderScreen} />
    </Stack.Navigator>
  );
}

// You can create multiple stack navigators for different sections
export function HomeStackNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="HomeDetail" component={PlaceholderScreen} />
    </Stack.Navigator>
  );
}

export function ProfileStackNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="ProfileDetail" component={PlaceholderScreen} />
    </Stack.Navigator>
  );
}
