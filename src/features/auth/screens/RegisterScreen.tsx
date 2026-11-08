// src/app/(auth)/register.tsx
import { useAlert } from '@/shared/components/ui/CustomAlert';
import { useAuthStore } from '@/shared/store/authStore';
import { usePushNotification } from '@/shared/hooks/usePushNotification';
import { zodResolver } from '@hookform/resolvers/zod';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { isAvailableAsync, showPhoneNumberHintAsync } from 'expo-phone-number-hint';
import { Link, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, ArrowRight, Check, Gift, RefreshCw, ShieldAlert, User, X } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  ActivityIndicator,
  Animated,
  DeviceEventEmitter,
  Dimensions,
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Linking
} from 'react-native';
import RNOtpVerify from 'react-native-otp-verify'; // ★ Auto OTP Package
import { toast } from 'sonner-native';
import * as z from 'zod';

const registerSchema = z.object({
  name: z.string()
    .min(2, 'Full name is required')
    .regex(/^[a-zA-Z\s]+$/, 'Only alphabets are allowed'),
  phone: z.string().regex(/^[6-9]\d{9}$/, 'Invalid Indian Mobile Number'),
});

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://www.bumbaskitchen.app/api';
const { width: screenWidth } = Dimensions.get('window');

export default function RegisterScreen() {
  const router = useRouter();
  const login = useAuthStore((state) => state.login);
  const { subscribeToPush } = usePushNotification();
  const { showAlert } = useAlert();
  const { phone: prefillPhone, referralCode: prefillReferralCode, code: prefillCode } = useLocalSearchParams<{
    phone?: string;
    referralCode?: string;
    code?: string;
  }>();
  const initialCode = (prefillReferralCode || prefillCode || '').trim().toUpperCase();

  const [referralInput, setReferralInput] = useState(initialCode);
  const [isValidatingReferral, setIsValidatingReferral] = useState(false);
  const [referralStatus, setReferralStatus] = useState<{
    applied: boolean;
    referrerName?: string;
    error?: string;
  }>({ applied: false });

  const validateReferral = async (codeToTest: string) => {
    const trimmed = codeToTest.trim().toUpperCase();
    if (!trimmed || trimmed.length !== 6) {
      setReferralStatus({ applied: false, error: 'Code must be 6 characters' });
      return;
    }
    setIsValidatingReferral(true);
    setReferralStatus({ applied: false });
    try {
      const res = await fetch(`${API_URL}/referral/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: trimmed, phone: phoneValue || undefined }),
      });
      const data = await res.json();
      if (data.success) {
        const refName = data.referrerName || data.referrer?.name || 'Friend';
        setReferralStatus({
          applied: true,
          referrerName: refName
        });
        toast.success(`Referral applied! Referred by ${refName} 🎉`);
      } else {
        setReferralStatus({
          applied: false,
          error: data.error || 'Invalid code'
        });
        toast.error(data.error || 'Invalid referral code');
      }
    } catch (err) {
      setReferralStatus({ applied: false, error: 'Failed to validate code' });
    } finally {
      setIsValidatingReferral(false);
    }
  };

  useEffect(() => {
    if (initialCode && initialCode.length === 6) {
      validateReferral(initialCode);
    }
  }, [initialCode]);

  const { control, handleSubmit, watch, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', phone: prefillPhone || '' },
  });

  // Auto-fill phone from Login page if passed
  useEffect(() => {
    if (prefillPhone) setValue('phone', prefillPhone);
  }, [prefillPhone]);

  const nameValue = watch('name');
  const phoneValue = watch('phone');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const inputRefs = useRef<Array<TextInput | null>>([]);
  const [step, setStep] = useState<'details' | 'otp'>('details');
  const [isLoading, setIsLoading] = useState(false);
  const [timeLeft, setTimeLeft] = useState(30);
  const [canResend, setCanResend] = useState(false);
  const [limitData, setLimitData] = useState({ ipLeft: 5, phoneLeft: 3, isBlocked: false, resetTime: '', reason: '' });

  const getDefaultBottom = (currentStep: 'details' | 'otp') => {
    return currentStep === 'details' ? 20 : 52;
  };
  const animatedBottom = useRef(new Animated.Value(getDefaultBottom(step))).current;

  const [hasPromptedOnTap, setHasPromptedOnTap] = useState(false);

  const requestPhoneHint = async () => {
    try {
      if (Platform.OS !== 'android') return;
      const isAvailable = await isAvailableAsync();
      if (isAvailable) {
        const phoneNumber = await showPhoneNumberHintAsync();
        if (phoneNumber) {
          const cleaned = phoneNumber.replace(/\D/g, '');
          const tenDigits = cleaned.slice(-10);
          setValue('phone', tenDigits, { shouldValidate: true });
        }
      }
    } catch (error) {
      console.log('Phone selection cancelled or failed', error);
    }
  };

  // ★ Auto Phone Number Hint (Alert Box) ★
  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      const initHint = async () => {
        try {
          if (Platform.OS !== 'android' || step !== 'details') return;
          // Check if onboarding is completed before showing prompt
          const isFirstRun = await AsyncStorage.getItem('isFirstRun');
          if (isFirstRun !== 'false') return;

          if (!isMounted) return;

          const showHint = async () => {
            if (isMounted) await requestPhoneHint();
          };

          if ((global as any).isSplashHidden) {
            showHint();
          } else {
            const { DeviceEventEmitter } = require('react-native');
            const sub = DeviceEventEmitter.addListener('splash_hidden', () => {
              showHint();
              sub.remove();
            });
            if (!isMounted) sub.remove();
          }
        } catch (error) {
          console.log('Init hint failed', error);
        }
      };

      // Call immediately if focused
      setTimeout(initHint, 300);

      // Also listen for onboarding completion if it happens while already mounted
      const sub = DeviceEventEmitter.addListener('onboarding_finished', () => {
        setTimeout(initHint, 500); // Small delay after fade out
      });

      return () => {
        isMounted = false;
        sub.remove();
      };
    }, [step, setValue])
  );

  useEffect(() => {
    Animated.timing(animatedBottom, {
      toValue: getDefaultBottom(step),
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [step]);

  useEffect(() => {
    const keyboardWillShow = (e: any) => {
      let targetBottom;
      if (step === 'otp') {
        targetBottom = e.endCoordinates.height - 30;
      } else {
        targetBottom = e.endCoordinates.height * 0.8 - 70;
      }
      Animated.timing(animatedBottom, {
        toValue: targetBottom,
        duration: 250,
        useNativeDriver: false,
      }).start();
    };
    const keyboardWillHide = () => {
      Animated.timing(animatedBottom, {
        toValue: getDefaultBottom(step),
        duration: 250,
        useNativeDriver: false,
      }).start();
    };

    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showListener = Keyboard.addListener(showEvent, keyboardWillShow);
    const hideListener = Keyboard.addListener(hideEvent, keyboardWillHide);
    return () => {
      showListener.remove();
      hideListener.remove();
    };
  }, [animatedBottom, step]);

  const scrollViewRef = useRef<ScrollView>(null);
  const scrollToInput = (yPosition: number) => {
    scrollViewRef.current?.scrollTo({ y: yPosition - 20, animated: true });
  };

  const fetchLimit = async (phoneVal: string = '') => {
    try {
      const res = await fetch(`${API_URL}/auth/phone/check-limit?phone=${phoneVal}`);
      const data = await res.json();
      if (data.success) {
        setLimitData(data);
      }
    } catch (e) {
      console.log('Limit check failed', e);
    }
  };

  useEffect(() => { if (phoneValue?.length === 10) fetchLimit(phoneValue); }, [phoneValue]);


  useEffect(() => {
    if (step === 'otp' && timeLeft > 0) {
      const timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
      return () => clearTimeout(timer);
    } else if (timeLeft === 0) setCanResend(true);
  }, [timeLeft, step]);

  // ★ Auto OTP Retrieval Logic ★
  useEffect(() => {
    if (step === 'otp') {
      const timer = setTimeout(() => inputRefs.current[0]?.focus(), 100);

      if (Platform.OS === 'android') {
        RNOtpVerify.getOtp()
          .then(() => {
            RNOtpVerify.addListener((message: string) => {
              try {
                if (message) {
                  const match = message.match(/(\d{6})/); // ৬ ডিজিটের OTP খুঁজবে
                  if (match && match[0]) {
                    const otpCode = match[0];
                    setOtp(otpCode.split(''));
                    Keyboard.dismiss();
                    verifyRegisterLogic(otpCode); // অটোমেটিক ভেরিফাই
                    RNOtpVerify.removeListener();
                  }
                }
              } catch (error) {
                console.log('Auto OTP Error:', error);
              }
            });
          })
          .catch(console.log);
      }

      return () => {
        clearTimeout(timer);
        if (Platform.OS === 'android') RNOtpVerify.removeListener();
      };
    }
  }, [step]);

  const formatResetTime = (dateStr: string) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }) + ' on ' + d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
  };

  const verifyRegisterLogic = async (otpValue: string) => {
    if (otpValue.length !== 6) return;
    setIsLoading(true);

    // --- 1. FORCE LOCATION PERMISSION FIRST ---
    let locationToSave = null;
    try {
      const { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setIsLoading(false);
        if (!canAskAgain) {
          showAlert({
            title: 'Location Required',
            message: 'Location is mandatory for new users. Please enable it in Settings.',
            confirmText: 'Open Settings',
            onConfirm: () => Linking.openSettings().catch(console.error),
          });
        } else {
          showAlert({
            title: 'Location Required',
            message: 'You must allow location to create an account.',
            confirmText: 'OK',
          });
        }
        return; // BLOCK REGISTRATION
      }
      
      let location = await Location.getCurrentPositionAsync({});
      locationToSave = { lat: location.coords.latitude, lng: location.coords.longitude };
    } catch (err) {
      setIsLoading(false);
      showAlert({
        title: 'Error',
        message: 'Could not get location. Please turn on GPS and try again.',
        confirmText: 'OK',
      });
      return; // BLOCK REGISTRATION
    }

    // --- 2. PROCEED WITH VERIFICATION ---
    try {
      const res = await fetch(`${API_URL}/auth/phone/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: phoneValue,
          otp: otpValue,
          referralCode: referralStatus.applied ? referralInput.trim().toUpperCase() : undefined,
        }),
      });
      const data = await res.json();
      if (data.success) {
        
        // Save the location silently since we already got it
        try {
          await fetch(`${API_URL}/user/login-address`, {
            method: 'PATCH',
            headers: { 
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${data.token}`
            },
            body: JSON.stringify(locationToSave),
          });
        } catch (e) {
          console.log('Location save error:', e);
        }

        await login(data.user, data.token);
        toast.success('Welcome to Bumbas Kitchen! 🎉');

        try {
          await subscribeToPush();
        } catch (e) {}

        router.replace('/');
      } else {
        toast.error(data.error || 'Verification failed');
        setIsLoading(false);
      }
    } catch (error) {
      toast.error('Registration failed. Please try again.');
      setIsLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    if (isNaN(Number(value))) return;
    const newOtp = [...otp];
    newOtp[index] = value.substring(value.length - 1);
    setOtp(newOtp);
    if (value && index < 5) inputRefs.current[index + 1]?.focus();
    const combinedOtp = newOtp.join('');
    if (combinedOtp.length === 6 && index === 5 && value) verifyRegisterLogic(combinedOtp);
  };

  const handleKeyPress = (index: number, key: string) => {
    if (key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const onRegisterSubmit = async (data: { name: string; phone: string }) => {
    if (limitData.isBlocked) {
      showAlert({
        title: 'Security Lock Active',
        message: `${limitData.reason} To protect your account from spam, we've temporarily paused OTPs.\n\nTry again at ${formatResetTime(limitData.resetTime)}`,
        confirmText: 'I Understand',
      });
      return;
    }
    setIsLoading(true);
    try {
      // Check if user already exists
      const checkRes = await fetch(`${API_URL}/auth/phone/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: data.phone, checkOnly: true }),
      });
      const checkData = await checkRes.json();
      
      if (checkData.success && checkData.exists) {
        setIsLoading(false);
        showAlert({
          title: 'Account Exists',
          message: 'An account with this phone number already exists. Redirecting you to login.',
          confirmText: 'Go to Login',
          onConfirm: () => router.replace({ pathname: '/(auth)/login', params: { phone: data.phone } }),
        });
        return;
      }

      const res = await fetch(`${API_URL}/auth/phone/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: data.name.trim(), phone: data.phone }),
      });
      const responseData = await res.json();
      if (responseData.success) {
        setStep('otp');
        setCanResend(false);
        setTimeLeft(30);
        setOtp(['', '', '', '', '', '']);
        fetchLimit(data.phone);
        toast.success('OTP sent successfully!');
      } else {
        toast.error(responseData.error || 'Failed to send OTP');
        if (responseData.isBlocked || res.status === 429) {
          setLimitData(prev => ({ ...prev, isBlocked: true, reason: responseData.error, resetTime: responseData.resetTime }));
          showAlert({
            title: 'Security Lock Active',
            message: `${responseData.error} To protect your account from spam, we've temporarily paused OTPs.\n\nTry again at ${formatResetTime(responseData.resetTime)}`,
            confirmText: 'I Understand',
          });
        }
      }
    } catch (error) {
      toast.error('Connection failed. Please check your internet.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.imageContainer}>
        <Image source={require('../../../../assets/images/login.webp')} style={styles.heroImage} contentFit="cover" />
        <View style={styles.overlay} />
      </View>

      <Animated.View style={[styles.bottomSheet, { bottom: animatedBottom }]}>
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {step === 'details' ? (
            <View style={styles.detailsStepContainer}>
              <View>
                <Text className="text-center text-gray-500 font-medium text-base mb-6">
                  Create your account
                </Text>

                <View className="space-y-2 mb-4">
                  <Controller
                    control={control}
                    name="name"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <View
                        className={`flex-row items-center border ${errors.name ? 'border-red-500' : 'border-gray-300'} rounded-xl bg-white overflow-hidden h-14`}
                      >
                        <View className="px-4 bg-gray-50 border-r border-gray-300 h-full justify-center">
                          <User size={18} color="#6b7280" />
                        </View>
                        <TextInput
                          className="flex-1 px-4 text-base text-gray-900 h-full font-medium"
                          placeholder="Full Name"
                          placeholderTextColor="#9ca3af"
                          onChangeText={(text) => {
                            const sanitized = text.replace(/[^a-zA-Z\s]/g, '');
                            const formatted = sanitized.split(' ').map(word => {
                              if (!word) return '';
                              return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
                            }).join(' ');
                            onChange(formatted);
                          }}
                          value={value}
                          editable={!isLoading}
                          onFocus={(event) => {
                            event.currentTarget.measure((fx, fy, width, height, px, py) => {
                              scrollToInput(py);
                            });
                          }}
                        />
                      </View>
                    )}
                  />
                  {errors.name && <Text className="text-red-500 text-xs mt-1 px-1">{errors.name.message}</Text>}
                </View>

                <View className="space-y-2">
                  <Controller
                    control={control}
                    name="phone"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <View
                        className={`flex-row items-center border ${errors.phone ? 'border-red-500' : 'border-gray-300'} rounded-xl bg-white overflow-hidden h-14`}
                      >
                        <View className="flex-row items-center px-4 bg-gray-50 border-r border-gray-300 h-full">
                          <Text className="text-xl mr-1">🇮🇳</Text>
                          <Text className="text-gray-600 font-medium text-base ml-1">+91</Text>
                        </View>
                        <TextInput
                          className="flex-1 px-4 text-base text-gray-900 h-full font-medium tracking-widest"
                          keyboardType="phone-pad"
                          maxLength={10}
                          placeholder="Enter Phone Number"
                          placeholderTextColor="#9ca3af"
                          autoComplete="tel" // ★ Auto Suggestion
                          textContentType="telephoneNumber" // ★ Auto Suggestion
                          importantForAutofill="yes"
                          onBlur={onBlur}
                          onChangeText={(text) => onChange(text.replace(/\D/g, ''))}
                          value={value}
                          editable={!isLoading}
                          onFocus={(event) => {
                            if (!value && !hasPromptedOnTap && step === 'details') {
                              setHasPromptedOnTap(true);
                              requestPhoneHint();
                            }
                            event.currentTarget.measure((fx, fy, width, height, px, py) => {
                              scrollToInput(py);
                            });
                          }}
                        />
                      </View>
                    )}
                  />
                  {errors.phone && <Text className="text-red-500 text-xs mt-1 px-1">{errors.phone.message}</Text>}
                  {phoneValue?.length === 10 && !limitData.isBlocked && (
                    <View className="flex-row items-center mt-2 px-1">
                      <ShieldAlert size={14} color={limitData.phoneLeft === 0 ? "#ef4444" : "#6b7280"} />
                      <Text className={`text-xs ml-1 font-medium ${limitData.phoneLeft === 0 ? "text-red-500" : "text-gray-500"}`}>
                        {limitData.phoneLeft} attempts left for this number
                      </Text>
                    </View>
                  )}
                </View>

                {/* --- REFERRAL CODE (OPTIONAL) --- */}
                <View className="mt-4">
                  {referralStatus.applied ? (
                    <View className="flex-row items-center justify-between bg-green-50 border border-green-200 rounded-xl px-4 py-3">
                      <View className="flex-row items-center flex-1 mr-2">
                        <View className="h-8 w-8 rounded-full bg-green-100 items-center justify-center mr-2.5">
                          <Check size={16} color="#16a34a" />
                        </View>
                        <View className="flex-1">
                          <Text className="text-xs font-bold text-green-800 font-sans">
                            Referral Applied: {referralInput.toUpperCase()}
                          </Text>
                          <Text className="text-[11px] text-green-700 font-medium font-sans">
                            Referred by {referralStatus.referrerName} (+50 Coins on orders ≥ ₹499)
                          </Text>
                        </View>
                      </View>
                      <TouchableOpacity
                        onPress={() => {
                          setReferralStatus({ applied: false });
                          setReferralInput('');
                        }}
                        className="p-1 rounded-full bg-green-200/50"
                      >
                        <X size={14} color="#15803d" />
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View>
                      <View className="flex-row items-center border border-gray-300 rounded-xl bg-white overflow-hidden h-14">
                        <View className="px-4 bg-gray-50 border-r border-gray-300 h-full justify-center">
                          <Gift size={18} color="#6b7280" />
                        </View>
                        <TextInput
                          className="flex-1 px-4 text-base text-gray-900 h-full font-medium uppercase tracking-wider"
                          placeholder="Referral Code (Optional)"
                          placeholderTextColor="#9ca3af"
                          maxLength={6}
                          autoCapitalize="characters"
                          autoCorrect={false}
                          value={referralInput}
                          onChangeText={(text) => {
                            const upper = text.toUpperCase().replace(/[^23456789ABCDEFGHJKLMNPQRSTUVWXYZ]/g, '');
                            setReferralInput(upper);
                            if (referralStatus.error) setReferralStatus({ applied: false });
                          }}
                          editable={!isLoading && !isValidatingReferral}
                          onFocus={(event) => {
                            event.currentTarget.measure((fx, fy, width, height, px, py) => {
                              scrollToInput(py);
                            });
                          }}
                        />
                        {referralInput.length === 6 ? (
                          <TouchableOpacity
                            onPress={() => validateReferral(referralInput)}
                            disabled={isValidatingReferral}
                            className="px-4 h-full justify-center bg-gray-50 border-l border-gray-200"
                          >
                            {isValidatingReferral ? (
                              <ActivityIndicator size="small" color="#e11d48" />
                            ) : (
                              <Text className="text-xs font-bold text-rose-600 font-sans">Apply</Text>
                            )}
                          </TouchableOpacity>
                        ) : referralInput.length === 0 ? (
                          <TouchableOpacity
                            onPress={async () => {
                              try {
                                const clip = await Clipboard.getStringAsync();
                                if (clip && clip.trim().length === 6) {
                                  const upper = clip.trim().toUpperCase().replace(/[^23456789ABCDEFGHJKLMNPQRSTUVWXYZ]/g, '');
                                  if (upper.length === 6) {
                                    setReferralInput(upper);
                                    validateReferral(upper);
                                  } else {
                                    toast.info('Clipboard code contains invalid characters');
                                  }
                                } else if (clip) {
                                  toast.info('Clipboard does not contain a 6-character code');
                                } else {
                                  toast.info('Clipboard is empty');
                                }
                              } catch (e) {
                                console.log('Paste error:', e);
                              }
                            }}
                            className="px-3.5 h-full justify-center bg-gray-50 border-l border-gray-200"
                          >
                            <Text className="text-xs font-bold text-gray-500 font-sans">Paste</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                      {referralStatus.error ? (
                        <Text className="text-red-500 text-xs mt-1 px-1 font-sans">{referralStatus.error}</Text>
                      ) : (
                        <Text className="text-gray-400 text-[11px] mt-1 px-1 font-sans">
                          Have a referral code from a friend? Enter it here.
                        </Text>
                      )}
                    </View>
                  )}
                </View>

                <TouchableOpacity
                  onPress={handleSubmit(onRegisterSubmit)}
                  disabled={isLoading || !nameValue || phoneValue.length !== 10}
                  className="h-14 w-full bg-[#ef4444] items-center justify-center rounded-xl mt-8"
                >
                  {isLoading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <View className="flex-row items-center">
                      <Text className="text-white font-bold text-lg mr-2">Send OTP</Text>
                      <ArrowRight size={20} color="#fff" />
                    </View>
                  )}
                </TouchableOpacity>
              </View>

              <View style={styles.signinContainer}>
                <Text className="text-sm text-gray-500">Already have an account? </Text>
                <Link href="/(auth)/login" asChild>
                  <TouchableOpacity>
                    <Text className="text-[#ef4444] font-bold">Sign in</Text>
                  </TouchableOpacity>
                </Link>
              </View>
            </View>
          ) : (
            <View className="space-y-6">
              <Text className="text-center text-gray-800 font-bold text-xl mb-1">
                Verify your number
              </Text>
              <Text className="text-center text-gray-500 text-sm mb-6">
                We have sent a verification code to{'\n'}
                <Text className="font-bold text-gray-700">+91 {phoneValue}</Text>
              </Text>

              <View className="flex-row justify-center space-x-2 sm:space-x-3 mb-6">
                {otp.map((digit, index) => (
                  <TextInput
                    key={index}
                    ref={(el) => { inputRefs.current[index] = el; }}
                    keyboardType="numeric"
                    maxLength={1}
                    value={digit}
                    textContentType="oneTimeCode"
                    onChangeText={(val) => handleOtpChange(index, val)}
                    onKeyPress={({ nativeEvent }) => handleKeyPress(index, nativeEvent.key)}
                    editable={!isLoading}
                    className="w-12 h-14 text-center text-2xl font-bold border-2 rounded-xl bg-white text-gray-900 mx-1"
                    style={{ borderColor: digit ? '#ef4444' : '#e5e7eb' }}
                    onFocus={(event) => {
                      event.currentTarget.measure((fx, fy, width, height, px, py) => {
                        scrollToInput(py);
                      });
                    }}
                  />
                ))}
              </View>

              <View className="flex-row items-center justify-between mb-8 px-2">
                <Text className="text-sm text-gray-500">Didn't receive code?</Text>
                {canResend ? (
                  <TouchableOpacity onPress={() => onRegisterSubmit({ name: nameValue, phone: phoneValue })} className="flex-row items-center">
                    <RefreshCw size={14} color="#ef4444" />
                    <Text className="text-[#ef4444] font-bold ml-1">Resend</Text>
                  </TouchableOpacity>
                ) : (
                  <Text className="text-gray-400 font-medium">Resend SMS in {timeLeft}s</Text>
                )}
              </View>

              <View className="flex-row space-x-3 pb-4">
                <TouchableOpacity
                  onPress={() => setStep('details')}
                  disabled={isLoading}
                  className="h-14 w-1/3 rounded-xl border border-gray-200 items-center justify-center flex-row bg-gray-50 mr-2"
                >
                  <ArrowLeft size={18} color="#4b5563" />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => verifyRegisterLogic(otp.join(''))}
                  disabled={isLoading}
                  className="h-14 flex-1 bg-[#ef4444] items-center justify-center rounded-xl shadow-sm"
                >
                  {isLoading ? <ActivityIndicator color="#fff" /> : <Text className="text-white font-bold text-lg">Verify & Sign Up</Text>}
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#ffffff' },
  imageContainer: { position: 'absolute', top: 0, left: 0, right: 0, height: screenWidth * (4 / 3), overflow: 'hidden' },
  heroImage: { width: '100%', height: '100%' },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.2)' },
  bottomSheet: { position: 'absolute', left: 0, right: 0, backgroundColor: '#ffffff', borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 24, paddingTop: 32, paddingBottom: Platform.OS === 'ios' ? 40 : 24, maxHeight: '80%' },
  scrollContent: { flexGrow: 1 },
  detailsStepContainer: { flex: 1, justifyContent: 'space-between' },
  signinContainer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 100 },
});