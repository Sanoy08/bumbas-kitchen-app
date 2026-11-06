// src/features/referral/screens/ReferralScreen.tsx

import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Share,
  Linking,
  RefreshControl,
  Platform,
  BackHandler,
  Modal,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import {
  ArrowLeft,
  ArrowRight,
  BarChart2,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Coins,
  Copy,
  Info,
  Link2,
  Percent,
  Share2,
  ShoppingCart,
  Sparkles,
  Users,
  Wallet,
  X,
  ShieldCheck,
} from 'lucide-react-native';
import { toast } from 'sonner-native';
import { useAuthStore } from '@/shared/store/authStore';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://www.bumbaskitchen.app/api';

type ReferredFriend = {
  id: string;
  name: string;
  phoneMasked: string;
  status: 'pending' | 'rewarded' | 'under_review' | 'rejected' | 'reversed';
  createdAt: string;
  rewardCreditedAt: string | null;
  coinsEarned: number;
  qualifyingOrderAmount: number | null;
};

type ReferralData = {
  referralCode: string;
  shareUrl: string;
  referralCount: number;
  maxReferrals: number;
  rewardPerReferral: number;
  minOrderAmount: number;
  coinValidityDays: number;
  totalCoinsEarned: number;
  canInviteMore: boolean;
  friends: ReferredFriend[];
};

export function ReferralScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const { user, token, isInitialized } = useAuthStore();

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [data, setData] = useState<ReferralData | null>(null);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);

  const fetchReferralStatus = useCallback(async () => {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`${API_URL}/referral/my-status`, { headers });
      const json = await res.json();

      if (json.success) {
        setData(json);
      } else {
        toast.error(json.error || 'Failed to load referral details');
      }
    } catch (err) {
      console.error('Error fetching referral status:', err);
      toast.error('Network error loading referrals');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    if (isInitialized) {
      if (!user) {
        router.replace('/(auth)/login');
      } else {
        fetchReferralStatus();
      }
    }
  }, [isInitialized, user, fetchReferralStatus]);

  const onRefresh = () => {
    setIsRefreshing(true);
    fetchReferralStatus();
  };

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(shop)');
    }
  }, [router]);

  useEffect(() => {
    const backAction = () => {
      if (isHistoryModalOpen) {
        setIsHistoryModalOpen(false);
        return true;
      }
      handleBack();
      return true;
    };
    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
    return () => backHandler.remove();
  }, [handleBack, isHistoryModalOpen]);

  const handleCopyCode = async () => {
    if (!data?.referralCode) return;
    await Clipboard.setStringAsync(data.referralCode);
    if (Platform.OS === 'android' || Platform.OS === 'ios') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    toast.success('Referral code copied to clipboard! 📋');
  };

  const getShareLink = () => {
    const code = data?.referralCode || '';
    return `https://www.bumbaskitchen.app/refer?code=${code}`;
  };

  const getShareMessage = () => {
    const code = data?.referralCode || '';
    return `Hey! Order delicious food from Bumba's Kitchen! 🍲 Use my referral code *${code}* during signup and get ₹20 in your wallet on your 1st order over ₹499! Download here: ${getShareLink()}`;
  };

  const handleCopyLink = async () => {
    const link = getShareLink();
    await Clipboard.setStringAsync(link);
    if (Platform.OS === 'android' || Platform.OS === 'ios') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    toast.success('Referral link copied to clipboard! 🔗');
  };

  const handleShareInvite = async () => {
    try {
      const message = getShareMessage();
      const whatsappUrl = `whatsapp://send?text=${encodeURIComponent(message)}`;
      const canOpen = await Linking.canOpenURL(whatsappUrl).catch(() => false);

      if (canOpen) {
        await Linking.openURL(whatsappUrl);
      } else {
        await Share.share({
          message,
          title: "Bumba's Kitchen Referral",
        });
      }
    } catch (e) {
      console.log('Share error:', e);
    }
  };

  if (!isInitialized || isLoading) {
    return (
      <View className="flex-1 justify-center items-center bg-white">
        <ActivityIndicator size="large" color="#e11d48" />
      </View>
    );
  }

  const referralCode = data?.referralCode || '------';
  const invitedCount = data?.friends?.length || 0;
  const completedCount = data?.referralCount || 0;
  const totalEarned = data?.totalCoinsEarned || 0;

  return (
    <View className="flex-1 bg-[#FFF1F3]">
      {/* --- FLOATING BACK BUTTON --- */}
      <TouchableOpacity
        onPress={handleBack}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        activeOpacity={0.8}
        style={{
          position: 'absolute',
          top: insets.top + 8,
          left: 16,
          zIndex: 50,
          backgroundColor: '#ffffff',
          width: 42,
          height: 42,
          borderRadius: 21,
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.15,
          shadowRadius: 4,
          elevation: 5,
        }}
      >
        <ArrowLeft size={20} color="#b91c1c" />
      </TouchableOpacity>

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 0 }}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} colors={['#b91c1c']} />}
      >
        {/* --- TOP HERO ARTWORK (refer.webp) --- */}
        <View style={{ width: screenWidth, aspectRatio: 4 / 2.35, backgroundColor: '#FFF1F3', overflow: 'hidden' }}>
          <Image
            source={require('../../../../assets/images/refer.webp')}
            style={{ width: '100%', height: '100%' }}
            contentFit="cover"
            contentPosition="top"
            priority="high"
          />
          {/* Seamless Bottom Fade Gradient */}
          <LinearGradient
            colors={['rgba(255, 241, 243, 0)', 'rgba(255, 241, 243, 0.7)', '#FFF1F3']}
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: 40,
            }}
          />
        </View>

        {/* --- MAIN CONTENT CARDS --- */}
        <View className="px-4 mt-1">
          {/* --- 1. TICKET: YOUR REFERRAL CODE --- */}
          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 24,
              borderWidth: 1.5,
              borderColor: '#FDA4AF',
              borderStyle: 'dashed',
              paddingVertical: 16,
              paddingHorizontal: 20,
              marginBottom: 16,
              shadowColor: '#E11D48',
              shadowOffset: { width: 0, height: 3 },
              shadowOpacity: 0.08,
              shadowRadius: 8,
              elevation: 2,
            }}
          >
            {/* Top Badge: Your Referral Code */}
            <View className="flex-row items-center justify-center mb-2">
              <View className="h-4 w-4 rounded-full bg-[#b91c1c] items-center justify-center mr-1.5">
                <Sparkles size={9} color="#ffffff" />
              </View>
              <Text className="text-xs font-bold text-[#880826] font-sans">
                Your Referral Code
              </Text>
            </View>

            {/* Code + Copy Button */}
            <TouchableOpacity
              onPress={handleCopyCode}
              activeOpacity={0.7}
              className="flex-row items-center justify-between bg-[#FFF0F3] rounded-2xl px-3 py-2.5"
            >
              {/* Left spacer matching copy button width to ensure mathematical center */}
              <View style={{ width: 44 }} />

              <Text
                className="text-2xl sm:text-3xl font-black text-[#880826] font-sans tracking-widest flex-1 text-center"
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {referralCode}
              </Text>

              <View className="h-11 w-11 rounded-xl bg-[#b91c1c] items-center justify-center shadow-sm">
                <Copy size={20} color="#ffffff" />
              </View>
            </TouchableOpacity>
          </View>

          {/* --- 2. ACTION BUTTONS: SHARE INVITE & COPY LINK --- */}
          <View className="flex-row gap-2.5 sm:gap-3 mb-5">
            <TouchableOpacity
              onPress={handleShareInvite}
              activeOpacity={0.85}
              className="flex-1 bg-[#b91c1c] py-3.5 px-2.5 sm:px-4 rounded-2xl flex-row items-center justify-center shadow-md shadow-rose-900/20"
            >
              <Share2 size={17} color="#ffffff" />
              <Text className="text-white font-bold text-xs sm:text-sm font-sans ml-1.5 sm:ml-2" numberOfLines={1}>
                Share Invite
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleCopyLink}
              activeOpacity={0.85}
              className="flex-1 bg-white border-2 border-[#b91c1c] py-3.5 px-2.5 sm:px-4 rounded-2xl flex-row items-center justify-center shadow-sm"
            >
              <Link2 size={17} color="#b91c1c" />
              <Text className="text-[#b91c1c] font-bold text-xs sm:text-sm font-sans ml-1.5 sm:ml-2" numberOfLines={1}>
                Copy Referral Link
              </Text>
            </TouchableOpacity>
          </View>

          {/* --- 3. HOW IT WORKS? CARD --- */}
          <View className="bg-white rounded-[26px] p-5 shadow-sm border border-rose-100/80 mb-5">
            <Text className="text-base font-bold text-[#880826] font-sans mb-4">How it Works?</Text>

            <View className="flex-row items-center justify-between">
              {/* Step 1 */}
              <View className="items-center flex-1 px-1">
                <View className="h-12 w-12 rounded-full bg-rose-50 border border-rose-100 items-center justify-center mb-2">
                  <Users size={20} color="#b91c1c" />
                </View>
                <Text className="text-[11px] font-semibold text-gray-800 font-sans text-center leading-tight">
                  Invite{'\n'}your friend
                </Text>
              </View>

              <ChevronRight size={16} color="#fda4af" />

              {/* Step 2 */}
              <View className="items-center flex-1 px-1">
                <View className="h-12 w-12 rounded-full bg-rose-50 border border-rose-100 items-center justify-center mb-2">
                  <ShoppingCart size={20} color="#b91c1c" />
                </View>
                <Text className="text-[11px] font-semibold text-gray-800 font-sans text-center leading-tight">
                  They place first order of ₹499+
                </Text>
              </View>

              <ChevronRight size={16} color="#fda4af" />

              {/* Step 3 */}
              <View className="items-center flex-1 px-1">
                <View className="h-12 w-12 rounded-full bg-rose-50 border border-rose-100 items-center justify-center mb-2">
                  <Wallet size={20} color="#b91c1c" />
                </View>
                <Text className="text-[11px] font-semibold text-gray-800 font-sans text-center leading-tight">
                  You both get{'\n'}₹20 in wallet
                </Text>
              </View>
            </View>
          </View>

          {/* --- 4. YOUR REFERRAL SUMMARY (CRIMSON TOP-TO-BOTTOM GRADIENT CARD) --- */}
          <LinearGradient
            colors={['#b91c1c', '#880826', '#540212']}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={{
              borderRadius: 26,
              paddingHorizontal: 16,
              paddingVertical: 18,
              marginBottom: 20,
              overflow: 'hidden',
              shadowColor: '#880826',
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.25,
              shadowRadius: 10,
              elevation: 4,
            }}
          >
            {/* Header */}
            <View className="flex-row justify-between items-center mb-3">
              <View className="flex-row items-center flex-1 mr-2">
                <BarChart2 size={16} color="#ffffff" />
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                  className="text-white font-bold text-[13px] ml-1.5 font-sans"
                >
                  Your Referral Summary
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsHistoryModalOpen(true)}
                activeOpacity={0.7}
                className="flex-row items-center py-1 px-2.5 rounded-lg bg-white/15"
                style={{ flexShrink: 0 }}
              >
                <Text
                  numberOfLines={1}
                  className="text-white text-[11px] font-semibold font-sans mr-1"
                >
                  View History
                </Text>
                <ArrowRight size={11} color="#ffffff" />
              </TouchableOpacity>
            </View>

            <View className="h-[1px] bg-white/20 mb-3.5" />

            {/* 3 Columns */}
            <View className="flex-row justify-between items-center">
              {/* Invited */}
              <View className="items-center flex-1">
                <View className="flex-row items-center mb-1">
                  <Users size={16} color="#ffffff" />
                  <Text className="text-2xl font-black text-white font-sans ml-1.5">
                    {invitedCount}
                  </Text>
                </View>
                <Text className="text-white/80 text-xs font-medium font-sans">Invited</Text>
              </View>

              <View className="w-[1px] h-9 bg-white/20" />

              {/* Completed */}
              <View className="items-center flex-1">
                <View className="flex-row items-center mb-1">
                  <CheckCircle2 size={16} color="#ffffff" />
                  <Text className="text-2xl font-black text-white font-sans ml-1.5">
                    {completedCount}
                  </Text>
                </View>
                <Text className="text-white/80 text-xs font-medium font-sans">Completed</Text>
              </View>

              <View className="w-[1px] h-9 bg-white/20" />

              {/* Total Earned */}
              <View className="items-center flex-1">
                <View className="flex-row items-center mb-1">
                  <Wallet size={16} color="#fef08a" />
                  <Text className="text-2xl font-black text-[#fef08a] font-sans ml-1.5">
                    ₹{totalEarned}
                  </Text>
                </View>
                <Text className="text-white/80 text-xs font-medium font-sans">Total Earned</Text>
              </View>
            </View>
          </LinearGradient>

          {/* --- 5. REFERRAL POLICY CARD --- */}
          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 26,
              padding: 20,
              borderWidth: 1,
              borderColor: 'rgba(254, 226, 226, 0.8)',
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.05,
              shadowRadius: 6,
              elevation: 3,
              zIndex: 10,
            }}
          >
            <View className="flex-row items-center mb-3">
              <Info size={17} color="#b91c1c" />
              <Text className="text-sm font-bold text-[#880826] font-sans ml-2">
                Referral Policy
              </Text>
            </View>

            <View className="divide-y divide-rose-50">
              <View className="flex-row items-center py-2.5">
                <ShoppingCart size={16} color="#b91c1c" />
                <Text className="text-xs font-medium text-gray-700 font-sans ml-3 flex-1">
                  Minimum first order: <Text className="font-bold text-gray-900">₹499</Text>
                </Text>
              </View>

              <View className="flex-row items-center py-2.5">
                <Wallet size={16} color="#b91c1c" />
                <Text className="text-xs font-medium text-gray-700 font-sans ml-3 flex-1">
                  Reward: <Text className="font-bold text-gray-900">₹20 for you and ₹20 for your friend</Text>
                </Text>
              </View>

              <View className="flex-row items-center py-2.5">
                <Calendar size={16} color="#b91c1c" />
                <Text className="text-xs font-medium text-gray-700 font-sans ml-3 flex-1">
                  Wallet reward expires in <Text className="font-bold text-gray-900">30 days</Text>
                </Text>
              </View>

              <View className="flex-row items-center py-2.5">
                <Coins size={16} color="#b91c1c" />
                <Text className="text-xs font-medium text-gray-700 font-sans ml-3 flex-1">
                  Maximum referral limit: <Text className="font-bold text-gray-900">5 friends</Text>
                </Text>
              </View>

              <View className="flex-row items-center py-2.5">
                <Percent size={16} color="#b91c1c" />
                <Text className="text-xs font-medium text-gray-700 font-sans ml-3 flex-1">
                  Wallet and coupon can&apos;t be used together
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* --- BOTTOM DECORATIVE ARTWORK (Underlapping Referral Policy Card) --- */}
        <View
          style={{
            width: screenWidth,
            height: Math.round(screenWidth * 0.28),
            overflow: 'hidden',
            marginTop: -Math.round(screenWidth * 0.14),
            zIndex: 1,
          }}
        >
          <Image
            source={require('../../../../assets/images/refer.webp')}
            style={{ width: '100%', height: '100%' }}
            contentFit="cover"
            contentPosition="bottom"
          />
          {/* Seamless Top Fade Gradient */}
          <LinearGradient
            colors={['#FFF1F3', 'rgba(255, 241, 243, 0.6)', 'rgba(255, 241, 243, 0)']}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 35,
            }}
          />
        </View>
      </ScrollView>

      {/* --- 6. VIEW HISTORY MODAL --- */}
      <Modal
        visible={isHistoryModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setIsHistoryModalOpen(false)}
      >
        <View className="flex-1 bg-black/50 justify-end">
          <Pressable
            style={{ position: 'absolute', inset: 0 }}
            onPress={() => setIsHistoryModalOpen(false)}
          />

          <View className="bg-white rounded-t-[32px] p-6 max-h-[80%]">
            {/* Modal Header */}
            <View className="flex-row justify-between items-center pb-4 border-b border-gray-100 mb-3">
              <View>
                <Text className="text-lg font-bold text-gray-900 font-sans">
                  Referral History
                </Text>
                <Text className="text-xs text-gray-500 font-sans">
                  {invitedCount} Friends Invited • {completedCount} Completed
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsHistoryModalOpen(false)}
                className="h-9 w-9 rounded-full bg-gray-100 items-center justify-center"
              >
                <X size={18} color="#4b5563" />
              </TouchableOpacity>
            </View>

            {/* List */}
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
              {!data?.friends || data.friends.length === 0 ? (
                <View className="items-center py-10">
                  <View className="h-14 w-14 rounded-full bg-rose-50 items-center justify-center mb-2">
                    <Users size={24} color="#b91c1c" />
                  </View>
                  <Text className="text-sm font-bold text-gray-800 font-sans">No friends invited yet</Text>
                  <Text className="text-xs text-gray-400 font-sans text-center mt-1 px-4">
                    Share your invite code with friends to see them listed here!
                  </Text>
                </View>
              ) : (
                data.friends.map((friend, idx) => {
                  const isLast = idx === data.friends.length - 1;
                  return (
                    <View
                      key={friend.id || idx}
                      className={`flex-row items-center justify-between py-3.5 ${
                        !isLast ? 'border-b border-gray-100' : ''
                      }`}
                    >
                      <View className="flex-row items-center flex-1 pr-3">
                        <View className="h-10 w-10 rounded-full bg-rose-100 items-center justify-center mr-3">
                          <Text className="text-rose-800 font-bold text-sm font-sans">
                            {friend.name?.charAt(0).toUpperCase() || 'U'}
                          </Text>
                        </View>
                        <View className="flex-1">
                          <Text className="text-xs font-bold text-gray-900 font-sans" numberOfLines={1}>
                            {friend.name}
                          </Text>
                          <View className="flex-row items-center mt-0.5">
                            <Text className="text-[11px] text-gray-500 font-medium font-sans">
                              {friend.phoneMasked}
                            </Text>
                            {friend.createdAt ? (
                              <>
                                <Text className="text-gray-300 mx-1.5">•</Text>
                                <Text className="text-[10px] text-gray-400 font-sans">
                                  {new Date(friend.createdAt).toLocaleDateString('en-IN', {
                                    day: 'numeric',
                                    month: 'short',
                                  })}
                                </Text>
                              </>
                            ) : null}
                          </View>
                        </View>
                      </View>

                      {/* Status Badges */}
                      <View>
                        {friend.status === 'rewarded' ? (
                          <View className="flex-row items-center bg-green-50 border border-green-200 px-3 py-1 rounded-full">
                            <CheckCircle2 size={12} color="#16a34a" />
                            <Text className="text-[11px] font-bold text-green-700 font-sans ml-1">
                              +₹20 Coins
                            </Text>
                          </View>
                        ) : friend.status === 'under_review' ? (
                          <View className="flex-row items-center bg-blue-50 border border-blue-200 px-3 py-1 rounded-full">
                            <ShieldCheck size={12} color="#2563eb" />
                            <Text className="text-[11px] font-bold text-blue-700 font-sans ml-1">
                              In Review
                            </Text>
                          </View>
                        ) : friend.status === 'rejected' || friend.status === 'reversed' ? (
                          <View className="flex-row items-center bg-gray-100 px-3 py-1 rounded-full">
                            <Text className="text-[11px] font-medium text-gray-500 font-sans">
                              Not Eligible
                            </Text>
                          </View>
                        ) : (
                          <View className="flex-row items-center bg-amber-50 border border-amber-200 px-3 py-1 rounded-full">
                            <Clock size={12} color="#d97706" />
                            <Text className="text-[11px] font-bold text-amber-700 font-sans ml-1">
                              Waiting Order
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

export default ReferralScreen;
