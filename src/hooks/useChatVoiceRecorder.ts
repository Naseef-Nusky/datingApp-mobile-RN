import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import {
  useAudioRecorder,
  useAudioRecorderState,
  RecordingPresets,
  setAudioModeAsync,
  requestRecordingPermissionsAsync,
} from 'expo-audio';
import { voiceUploadMetaFromUri, type ChatUploadFile } from '../utils/chatMedia';

const MIN_RECORDING_MS = 600;

type Opts = {
  onRecorded: (file: ChatUploadFile) => Promise<void> | void;
  blocked?: boolean;
};

/**
 * Tap-mic voice recorder for chat (Cap ChatMessageComposer parity).
 */
export function useChatVoiceRecorder({ onRecorded, blocked = false }: Opts) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 250);
  const [phase, setPhase] = useState<'idle' | 'starting' | 'recording' | 'sending'>('idle');
  const [recordingTime, setRecordingTime] = useState(0);
  const startedAtRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const onRecordedRef = useRef(onRecorded);
  onRecordedRef.current = onRecorded;

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const resetUi = useCallback(() => {
    clearTimer();
    setRecordingTime(0);
    setPhase('idle');
  }, [clearTimer]);

  useEffect(() => {
    return () => {
      clearTimer();
      try {
        if (recorder.isRecording) {
          void recorder.stop();
        }
      } catch {
        /* ignore */
      }
    };
  }, [clearTimer, recorder]);

  const startLockedRecording = useCallback(async () => {
    if (blocked || phase !== 'idle') return;
    setPhase('starting');
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Microphone', 'Allow microphone access in Settings to send voice messages.');
        resetUi();
        return;
      }
      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record();
      startedAtRef.current = Date.now();
      setPhase('recording');
      setRecordingTime(0);
      clearTimer();
      timerRef.current = setInterval(() => {
        setRecordingTime((t) => t + 1);
      }, 1000);
    } catch (e: any) {
      Alert.alert('Voice', e?.message || 'Could not start recording.');
      resetUi();
    }
  }, [blocked, clearTimer, phase, recorder, resetUi]);

  const cancelRecording = useCallback(async () => {
    try {
      if (recorder.isRecording || phase === 'starting' || phase === 'recording') {
        await recorder.stop();
      }
    } catch {
      /* ignore */
    }
    resetUi();
    try {
      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: false,
      });
    } catch {
      /* ignore */
    }
  }, [phase, recorder, resetUi]);

  const sendRecording = useCallback(async () => {
    if (phase !== 'recording' && phase !== 'starting') return;
    setPhase('sending');
    clearTimer();
    const elapsed = Date.now() - startedAtRef.current;
    try {
      await recorder.stop();
      const uri = recorder.uri;
      if (!uri || elapsed < MIN_RECORDING_MS) {
        Alert.alert('Voice', 'Recording too short. Speak for at least 1 second, then tap Send.');
        resetUi();
        return;
      }
      const file = voiceUploadMetaFromUri(uri);
      await onRecordedRef.current(file);
    } catch (e: any) {
      Alert.alert('Voice', e?.response?.data?.message || e?.message || 'Failed to send voice message');
    } finally {
      try {
        await setAudioModeAsync({
          playsInSilentMode: true,
          allowsRecording: false,
        });
      } catch {
        /* ignore */
      }
      resetUi();
    }
  }, [clearTimer, phase, recorder, resetUi]);

  const isRecording = phase === 'recording' || Boolean(recorderState.isRecording);
  const isStarting = phase === 'starting';
  const isVoiceActive = phase === 'recording' || phase === 'starting' || phase === 'sending';

  return {
    isRecording,
    isStarting,
    isVoiceActive,
    recordingTime,
    voiceSupported: true,
    startLockedRecording,
    sendRecording,
    cancelRecording,
  };
}
