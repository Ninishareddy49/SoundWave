/**
 * @file Audio Permissions Hook
 *
 * Manages microphone permission requests for expo-av.
 */

import { useState, useEffect, useCallback } from "react";
import { Audio } from "expo-av";

/**
 * Custom hook for managing microphone permissions.
 *
 * @returns {{ hasPermission: boolean, requestPermission: () => Promise<boolean> }}
 */
export default function useAudioPermissions() {
  const [hasPermission, setHasPermission] = useState(false);

  useEffect(() => {
    checkPermission();
  }, []);

  /**
   * Checks the current microphone permission status.
   */
  const checkPermission = async () => {
    try {
      const { status } = await Audio.getPermissionsAsync();
      setHasPermission(status === "granted");
    } catch (err) {
      console.warn("Audio permission check error:", err);
    }
  };

  /**
   * Requests microphone permission from the user.
   *
   * @returns {Promise<boolean>} Whether permission was granted.
   */
  const requestPermission = useCallback(async () => {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      const granted = status === "granted";
      setHasPermission(granted);
      return granted;
    } catch (err) {
      console.warn("Audio permission request error:", err);
      return false;
    }
  }, []);

  return { hasPermission, requestPermission };
}
