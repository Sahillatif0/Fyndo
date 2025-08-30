import React from 'react';
import { View, Text, TouchableOpacity, Modal, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface AlertButton {
  text: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
}

interface CustomAlertProps {
  visible: boolean;
  title: string;
  message?: string;
  buttons?: AlertButton[];
  onDismiss?: () => void;
}

const { width, height } = Dimensions.get('window');

export const CustomAlert: React.FC<CustomAlertProps> = ({
  visible,
  title,
  message,
  buttons = [{ text: 'OK' }],
  onDismiss
}) => {
  const handleButtonPress = (button: AlertButton) => {
    if (button.onPress) {
      button.onPress();
    }
    if (onDismiss) {
      onDismiss();
    }
  };

  const getIconForTitle = (title: string) => {
    if (title.includes('Error') || title.includes('Failed')) {
      return <Ionicons name="close-circle" size={24} color="#EF4444" />;
    }
    if (title.includes('Success') || title.includes('🎉')) {
      return <Ionicons name="checkmark-circle" size={24} color="#10B981" />;
    }
    if (title.includes('Found') || title.includes('🎯')) {
      return <Ionicons name="search-circle" size={24} color="#F97316" />;
    }
    if (title.includes('Register') || title.includes('🏷️')) {
      return <Ionicons name="pricetag" size={24} color="#F97316" />;
    }
    if (title.includes('QR') || title.includes('Scan')) {
      return <Ionicons name="qr-code" size={24} color="#F97316" />;
    }
    if (title.includes('Logout')) {
      return <Ionicons name="log-out-outline" size={24} color="#EF4444" />;
    }
    return <Ionicons name="information-circle" size={24} color="#F97316" />;
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onDismiss}
    >
      <View className="flex-1 bg-black/60 items-center justify-center px-6">
        <View className="bg-white rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl">
          {/* Header with Icon and Title */}
          <View className="items-center pt-8 pb-6 px-6">
            <View className="w-16 h-16 bg-orange-100 rounded-full items-center justify-center mb-4">
              {getIconForTitle(title)}
            </View>
            <Text className="text-xl font-semibold text-gray-900 text-center mb-2">
              {title}
            </Text>
            {message && (
              <Text className="text-gray-500 text-center text-sm leading-5 px-4">
                {message}
              </Text>
            )}
          </View>

          {/* Buttons */}
          {buttons.length === 2 ? (
            // Two buttons - primary first, then secondary
            <View className="px-6 pb-6">
              {(() => {
                // Sort buttons: cancel/secondary button first, then primary action
                const sortedButtons = [...buttons].sort((a, b) => {
                  if (a.style === 'cancel') return 1; // cancel goes to bottom
                  if (b.style === 'cancel') return -1; // non-cancel goes to top
                  return 0;
                });
                
                const primaryButton = sortedButtons[0]; // First button (non-cancel)
                const secondaryButton = sortedButtons[1]; // Second button (cancel/secondary)
                
                return (
                  <>
                    <TouchableOpacity
                      className={`rounded-2xl py-4 mb-3 ${
                        primaryButton.style === 'destructive' ? 'bg-red-500' : 'bg-orange-500'
                      }`}
                      onPress={() => handleButtonPress(primaryButton)}
                    >
                      <Text className="text-white font-semibold text-center text-base">
                        {primaryButton.text}
                      </Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity
                      className="bg-gray-100 rounded-2xl py-4"
                      onPress={() => handleButtonPress(secondaryButton)}
                    >
                      <Text className="text-gray-700 font-medium text-center text-base">
                        {secondaryButton.text}
                      </Text>
                    </TouchableOpacity>
                  </>
                );
              })()}
            </View>
          ) : buttons.length === 1 ? (
            // Single button
            <View className="px-6 pb-6">
              <TouchableOpacity
                className={`rounded-2xl py-4 ${
                  buttons[0].style === 'destructive' 
                    ? 'bg-red-500' 
                    : buttons[0].style === 'cancel'
                    ? 'bg-gray-100'
                    : 'bg-orange-500'
                }`}
                onPress={() => handleButtonPress(buttons[0])}
              >
                <Text 
                  className={`font-semibold text-center text-base ${
                    buttons[0].style === 'destructive' 
                      ? 'text-white' 
                      : buttons[0].style === 'cancel'
                      ? 'text-gray-700'
                      : 'text-white'
                  }`}
                >
                  {buttons[0].text}
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            // Multiple buttons - stack vertically
            <View className="px-6 pb-6">
              {buttons.map((button, index) => (
                <TouchableOpacity
                  key={index}
                  className={`rounded-2xl py-4 ${
                    index < buttons.length - 1 ? 'mb-3' : ''
                  } ${
                    button.style === 'destructive' 
                      ? 'bg-red-500' 
                      : button.style === 'cancel'
                      ? 'bg-gray-100'
                      : 'bg-orange-500'
                  }`}
                  onPress={() => handleButtonPress(button)}
                >
                  <Text 
                    className={`font-semibold text-center text-base ${
                      button.style === 'destructive' 
                        ? 'text-white' 
                        : button.style === 'cancel'
                        ? 'text-gray-700'
                        : 'text-white'
                    }`}
                  >
                    {button.text}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

// Alert hook for easy usage throughout the app
export const useCustomAlert = () => {
  const [alertConfig, setAlertConfig] = React.useState<{
    visible: boolean;
    title: string;
    message?: string;
    buttons?: AlertButton[];
  }>({
    visible: false,
    title: '',
    message: '',
    buttons: []
  });

  const showAlert = (
    title: string,
    message?: string,
    buttons?: AlertButton[]
  ) => {
    setAlertConfig({
      visible: true,
      title,
      message,
      buttons: buttons || [{ text: 'OK' }]
    });
  };

  const hideAlert = () => {
    setAlertConfig(prev => ({ ...prev, visible: false }));
  };

  const AlertComponent = () => (
    <CustomAlert
      visible={alertConfig.visible}
      title={alertConfig.title}
      message={alertConfig.message}
      buttons={alertConfig.buttons}
      onDismiss={hideAlert}
    />
  );

  return {
    showAlert,
    hideAlert,
    AlertComponent
  };
};
