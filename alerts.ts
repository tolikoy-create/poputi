import { Alert, Platform, type AlertButton } from 'react-native';

/**
 * Cross-platform alert.
 *
 * react-native-web ships `Alert.alert` as a no-op, so on the web build
 * (including the iOS PWA) confirmation and error dialogs would silently
 * disappear. Native platforms keep the regular system alert; on web we fall
 * back to the browser dialogs, mapping a two-button alert to confirm/cancel.
 */
export function showAlert(title: string, message?: string, buttons?: AlertButton[]) {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    Alert.alert(title, message, buttons);
    return;
  }

  const text = [title, message].filter(Boolean).join('\n\n');

  if (!buttons || buttons.length === 0) {
    window.alert(text);
    return;
  }

  if (buttons.length === 1) {
    window.alert(text);
    buttons[0].onPress?.();
    return;
  }

  const cancelButton = buttons.find((button) => button.style === 'cancel');
  const confirmButton = buttons.find((button) => button.style !== 'cancel');

  if (!cancelButton || !confirmButton) {
    window.alert(text);
    return;
  }

  if (window.confirm(text)) {
    confirmButton.onPress?.();
  } else {
    cancelButton.onPress?.();
  }
}
