// src/features/referral/screens/ReferralHistoryScreen.tsx

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  Share,
  Platform,
  BackHandler,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowLeft,
  Users,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Wallet,
  Share2,
  Gift,
  Info,
  Sparkles,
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
  cumulativeSpent?: number;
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

type FilterTab = 'all' | 'completed' | 'pending';

export function ReferralHistoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, token, isInitialized } = useAuthStore();

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [data, setData] = useState<ReferralData | null>(null);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');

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
      console.error('Error fetching referral history:', err);
      toast.error('Network error loading referral history');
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
      router.replace('/account/refer');
    }
  }, [router]);

  useEffect(() => {
    const backAction = () => {
      handleBack();
      return true;
    };
    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
    return () => backHandler.remove();
  }, [handleBack]);

  const handleShareInvite = async () => {
    try {
      const code = data?.referralCode || (user as any)?.referralCode || '';
      const link = `https://www.bumbaskitchen.app/refer?code=${code}`;
      const message = `Hey! Order delicious food from Bumba's Kitchen! 🍲 Use my referral code *${code}* during signup and get 50 Coins in your wallet on orders over ₹499! Download here: ${link}`;

      await Share.share({
        message,
        title: "Bumba's Kitchen Referral",
      });
    } catch (e) {
      console.log('Share error:', e);
    }
  };

  const friends = data?.friends || [];
  const completedFriends = useMemo(() => friends.filter((f) => f.status === 'rewarded'), [friends]);
  const pendingFriends = useMemo(
    () => friends.filter((f) => f.status !== 'rewarded' && f.status !== 'rejected' && f.status !== 'reversed'),
    [friends]
  );

  const filteredFriends = useMemo(() => {
    if (activeTab === 'completed') return completedFriends;
    if (activeTab === 'pending') return pendingFriends;
    return friends;
  }, [activeTab, friends, completedFriends, pendingFriends]);

  const invitedCount = friends.length;
  const completedCount = completedFriends.length;
  const maxReferrals = data?.maxReferrals || 5;
  const totalCoinsEarned = data?.totalCoinsEarned || completedCount * (data?.rewardPerReferral || 50);

  if (!isInitialized || isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFFFFF', paddingTop: insets.top }}>
        <ActivityIndicator size="large" color="#e11d48" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#F9FAFB' }}>
      {/* --- TOP APP BAR --- */}
      <View
        style={{
          paddingTop: insets.top + 8,
          paddingBottom: 14,
          paddingHorizontal: 16,
          backgroundColor: '#FFFFFF',
          borderBottomWidth: 1,
          borderBottomColor: '#F3F4F6',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <TouchableOpacity
          onPress={handleBack}
          activeOpacity={0.7}
          style={{
            height: 40,
            width: 40,
            borderRadius: 20,
            backgroundColor: '#F9FAFB',
            borderWidth: 1,
            borderColor: '#E5E7EB',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ArrowLeft size={20} color="#1f2937" />
        </TouchableOpacity>

        <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 8 }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: '#111827' }}>
            Referral History
          </Text>
          <Text style={{ fontSize: 11, fontWeight: '500', color: '#6B7280', marginTop: 2 }}>
            {completedCount} Completed • {totalCoinsEarned} Coins Earned
          </Text>
        </View>

        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 60 }}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} colors={['#e11d48']} />
        }
      >
        {/* --- 1. SUMMARY HERO CARD --- */}
        <LinearGradient
          colors={['#b91c1c', '#880826', '#540212']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={{
            borderRadius: 24,
            padding: 18,
            marginBottom: 20,
            shadowColor: '#880826',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.25,
            shadowRadius: 10,
            elevation: 4,
          }}
        >
          {/* Top Label */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Sparkles size={16} color="#fef08a" />
              <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 12, marginLeft: 6, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Total Referral Rewards
              </Text>
            </View>
            <View style={{ backgroundColor: 'rgba(255, 255, 255, 0.15)', paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999 }}>
              <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '600' }}>
                50 Coins / Friend
              </Text>
            </View>
          </View>

          {/* 3 Stats Columns */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 }}>
            {/* Invited */}
            <View style={{ alignItems: 'center', flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                <Users size={16} color="#ffffff" />
                <Text style={{ fontSize: 24, fontWeight: '900', color: '#FFFFFF', marginLeft: 6 }}>
                  {invitedCount}
                </Text>
              </View>
              <Text style={{ color: 'rgba(255, 255, 255, 0.8)', fontSize: 12, fontWeight: '500' }}>Invited</Text>
            </View>

            <View style={{ width: 1, height: 36, backgroundColor: 'rgba(255, 255, 255, 0.2)' }} />

            {/* Completed */}
            <View style={{ alignItems: 'center', flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                <CheckCircle2 size={16} color="#ffffff" />
                <Text style={{ fontSize: 24, fontWeight: '900', color: '#FFFFFF', marginLeft: 6 }}>
                  {completedCount}
                </Text>
              </View>
              <Text style={{ color: 'rgba(255, 255, 255, 0.8)', fontSize: 12, fontWeight: '500' }}>Completed</Text>
            </View>

            <View style={{ width: 1, height: 36, backgroundColor: 'rgba(255, 255, 255, 0.2)' }} />

            {/* Total Earned */}
            <View style={{ alignItems: 'center', flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                <Wallet size={16} color="#fef08a" />
                <Text style={{ fontSize: 24, fontWeight: '900', color: '#fef08a', marginLeft: 6 }}>
                  {totalCoinsEarned}
                </Text>
              </View>
              <Text style={{ color: 'rgba(255, 255, 255, 0.8)', fontSize: 12, fontWeight: '500' }}>Coins Earned</Text>
            </View>
          </View>

          {/* Info Row */}
          <View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(255, 255, 255, 0.15)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Sparkles size={14} color="#fef08a" />
              <Text style={{ color: 'rgba(255, 255, 255, 0.9)', fontSize: 11, fontWeight: '600', marginLeft: 6 }}>
                Invite friends & earn 50 Coins
              </Text>
            </View>
            <Text style={{ color: '#fef08a', fontWeight: '700', fontSize: 11 }}>
              Min order ₹499
            </Text>
          </View>

          {/* Quick Invite & Code Row */}
          <View
            style={{
              marginTop: 10,
              paddingTop: 10,
              borderTopWidth: 1,
              borderTopColor: 'rgba(255, 255, 255, 0.12)',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={{ color: 'rgba(255, 255, 255, 0.75)', fontSize: 11, fontWeight: '600' }}>
                Your Code:
              </Text>
              <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 13, letterSpacing: 1, marginLeft: 6 }}>
                {data?.referralCode || (user as any)?.referralCode || '------'}
              </Text>
            </View>

            <TouchableOpacity
              onPress={handleShareInvite}
              activeOpacity={0.8}
              style={{
                backgroundColor: '#FFFFFF',
                paddingVertical: 5,
                paddingHorizontal: 12,
                borderRadius: 999,
                flexDirection: 'row',
                alignItems: 'center',
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.1,
                shadowRadius: 2,
                elevation: 1,
              }}
            >
              <Share2 size={12} color="#b91c1c" />
              <Text style={{ color: '#b91c1c', fontWeight: '700', fontSize: 11, marginLeft: 5 }}>
                Share Invite
              </Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>

        {/* --- 2. FILTER TABS (Using Pure Native Styles for Stability) --- */}
        <View style={{ flexDirection: 'row', backgroundColor: '#F3F4F6', padding: 4, borderRadius: 16, marginBottom: 16 }}>
          <TouchableOpacity
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setActiveTab('all');
            }}
            activeOpacity={0.7}
            style={[
              { flex: 1, paddingVertical: 8, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
              activeTab === 'all' && {
                backgroundColor: '#FFFFFF',
                elevation: 2,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.08,
                shadowRadius: 2,
              },
            ]}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: activeTab === 'all' ? '700' : '500',
                color: activeTab === 'all' ? '#111827' : '#6B7280',
              }}
            >
              All ({friends.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setActiveTab('completed');
            }}
            activeOpacity={0.7}
            style={[
              { flex: 1, paddingVertical: 8, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
              activeTab === 'completed' && {
                backgroundColor: '#FFFFFF',
                elevation: 2,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.08,
                shadowRadius: 2,
              },
            ]}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: activeTab === 'completed' ? '700' : '500',
                color: activeTab === 'completed' ? '#15803D' : '#6B7280',
              }}
            >
              Completed ({completedFriends.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setActiveTab('pending');
            }}
            activeOpacity={0.7}
            style={[
              { flex: 1, paddingVertical: 8, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
              activeTab === 'pending' && {
                backgroundColor: '#FFFFFF',
                elevation: 2,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.08,
                shadowRadius: 2,
              },
            ]}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: activeTab === 'pending' ? '700' : '500',
                color: activeTab === 'pending' ? '#B45309' : '#6B7280',
              }}
            >
              Pending ({pendingFriends.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* --- 3. REFERRAL LIST --- */}
        {filteredFriends.length === 0 ? (
          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 24,
              padding: 32,
              alignItems: 'center',
              borderWidth: 1,
              borderColor: '#F3F4F6',
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.04,
              shadowRadius: 6,
              elevation: 1,
              marginVertical: 8,
            }}
          >
            <View style={{ height: 64, width: 64, borderRadius: 32, backgroundColor: '#FFF1F2', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
              <Gift size={28} color="#b91c1c" />
            </View>
            <Text style={{ fontSize: 16, fontWeight: '700', color: '#111827', textAlign: 'center' }}>
              {activeTab === 'all'
                ? 'No Friends Invited Yet'
                : activeTab === 'completed'
                ? 'No Completed Referrals'
                : 'No Pending Referrals'}
            </Text>
            <Text style={{ fontSize: 12, color: '#6B7280', textAlign: 'center', marginTop: 6, marginBottom: 24, paddingHorizontal: 16, lineHeight: 18 }}>
              {activeTab === 'all'
                ? 'Share your referral code with your friends and earn 50 Coins once their total orders reach ₹499+!'
                : activeTab === 'completed'
                ? 'Once your referred friends complete orders of ₹499+, they will appear here.'
                : 'All your invited friends have completed their orders!'}
            </Text>

            {data?.canInviteMore && (
              <TouchableOpacity
                onPress={handleShareInvite}
                activeOpacity={0.85}
                style={{
                  backgroundColor: '#b91c1c',
                  paddingVertical: 12,
                  paddingHorizontal: 24,
                  borderRadius: 16,
                  flexDirection: 'row',
                  alignItems: 'center',
                  shadowColor: '#880826',
                  shadowOffset: { width: 0, height: 3 },
                  shadowOpacity: 0.2,
                  shadowRadius: 6,
                  elevation: 3,
                }}
              >
                <Share2 size={16} color="#ffffff" />
                <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 12, marginLeft: 8 }}>
                  Share Invite Code
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 24,
              padding: 16,
              borderWidth: 1,
              borderColor: '#F3F4F6',
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.04,
              shadowRadius: 6,
              elevation: 1,
            }}
          >
            {filteredFriends.map((friend, idx) => {
              const initial = friend.name ? friend.name.charAt(0).toUpperCase() : 'U';
              const isRewarded = friend.status === 'rewarded';
              const isUnderReview = friend.status === 'under_review';
              const isRejected = friend.status === 'rejected' || friend.status === 'reversed';
              const isLast = idx === filteredFriends.length - 1;

              const formattedDate = friend.createdAt
                ? new Date(friend.createdAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })
                : null;

              return (
                <View
                  key={friend.id || idx}
                  style={{
                    paddingVertical: 14,
                    borderBottomWidth: !isLast ? 1 : 0,
                    borderBottomColor: '#F3F4F6',
                  }}
                >
                  {/* Top: Avatar + Friend Info + Status Pill */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, paddingRight: 10 }}>
                      <View
                        style={{
                          height: 42,
                          width: 42,
                          borderRadius: 21,
                          backgroundColor: isRewarded ? '#F0FDF4' : '#FFF1F2',
                          borderWidth: 1,
                          borderColor: isRewarded ? '#DCFCE7' : '#FFE4E6',
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginRight: 10,
                        }}
                      >
                        <Text style={{ color: isRewarded ? '#15803D' : '#9F1239', fontWeight: '900', fontSize: 16 }}>
                          {initial}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: '#111827' }} numberOfLines={1}>
                          {friend.name}
                        </Text>
                        <Text style={{ fontSize: 11, color: '#6B7280', fontWeight: '500', marginTop: 1 }}>
                          {friend.phoneMasked} • {formattedDate || 'Recent'}
                        </Text>
                      </View>
                    </View>

                    {/* Right: Status Pill */}
                    <View>
                      {isRewarded ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#BBF7D0', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}>
                          <CheckCircle2 size={12} color="#16a34a" />
                          <Text style={{ fontSize: 11, fontWeight: '700', color: '#15803D', marginLeft: 4 }}>
                            +50 Coins
                          </Text>
                        </View>
                      ) : isUnderReview ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}>
                          <ShieldCheck size={12} color="#2563eb" />
                          <Text style={{ fontSize: 11, fontWeight: '700', color: '#1D4ED8', marginLeft: 4 }}>
                            In Review
                          </Text>
                        </View>
                      ) : isRejected ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#F3F4F6', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}>
                          <Text style={{ fontSize: 11, fontWeight: '500', color: '#6B7280' }}>
                            Not Eligible
                          </Text>
                        </View>
                      ) : (
                        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}>
                          <Clock size={12} color="#d97706" />
                          <Text style={{ fontSize: 11, fontWeight: '700', color: '#B45309', marginLeft: 4 }}>
                            Waiting Order
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>

                  {/* Visual Step Tracker Line ("কী কী বাকি আছে") */}
                  {!isRejected ? (
                    <View style={{ marginTop: 10, backgroundColor: '#F9FAFB', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#F3F4F6' }}>
                      {/* Step Nodes & Connecting Line */}
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 }}>
                        {/* Step 1: Joined */}
                        <View style={{ alignItems: 'center', width: 68 }}>
                          <View
                            style={{
                              width: 22,
                              height: 22,
                              borderRadius: 11,
                              backgroundColor: '#DCFCE7',
                              borderWidth: 1.5,
                              borderColor: '#16A34A',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <CheckCircle2 size={12} color="#16A34A" />
                          </View>
                          <Text style={{ fontSize: 10, fontWeight: '700', color: '#16A34A', marginTop: 3 }}>
                            1. Joined
                          </Text>
                        </View>

                        {/* Line 1 -> 2 */}
                        <View
                          style={{
                            flex: 1,
                            height: 2,
                            backgroundColor: isRewarded || isUnderReview ? '#16A34A' : '#E5E7EB',
                            marginHorizontal: 4,
                            marginBottom: 12,
                          }}
                        />

                        {/* Step 2: 1st Order ₹499+ */}
                        <View style={{ alignItems: 'center', width: 88 }}>
                          <View
                            style={{
                              width: 22,
                              height: 22,
                              borderRadius: 11,
                              backgroundColor: isRewarded ? '#DCFCE7' : isUnderReview ? '#DBEAFE' : '#FEF3C7',
                              borderWidth: 1.5,
                              borderColor: isRewarded ? '#16A34A' : isUnderReview ? '#2563EB' : '#D97706',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            {isRewarded ? (
                              <CheckCircle2 size={12} color="#16A34A" />
                            ) : isUnderReview ? (
                              <Clock size={12} color="#2563EB" />
                            ) : (
                              <Clock size={12} color="#D97706" />
                            )}
                          </View>
                          <Text
                            style={{
                              fontSize: 10,
                              fontWeight: '700',
                              color: isRewarded ? '#16A34A' : isUnderReview ? '#2563EB' : '#D97706',
                              marginTop: 3,
                              textAlign: 'center',
                            }}
                          >
                            {isRewarded
                              ? '2. ₹499+ Done'
                              : isUnderReview
                              ? '2. In Review'
                              : friend.cumulativeSpent && friend.cumulativeSpent > 0
                              ? `2. ₹${friend.cumulativeSpent}/₹499`
                              : '2. ₹499+ Orders'}
                          </Text>
                        </View>

                        {/* Line 2 -> 3 */}
                        <View
                          style={{
                            flex: 1,
                            height: 2,
                            backgroundColor: isRewarded ? '#16A34A' : '#E5E7EB',
                            marginHorizontal: 4,
                            marginBottom: 12,
                          }}
                        />

                        {/* Step 3: 50 Coins Reward */}
                        <View style={{ alignItems: 'center', width: 68 }}>
                          <View
                            style={{
                              width: 22,
                              height: 22,
                              borderRadius: 11,
                              backgroundColor: isRewarded ? '#DCFCE7' : '#F3F4F6',
                              borderWidth: 1.5,
                              borderColor: isRewarded ? '#16A34A' : '#D1D5DB',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Gift size={12} color={isRewarded ? '#16A34A' : '#9CA3AF'} />
                          </View>
                          <Text
                            style={{
                              fontSize: 10,
                              fontWeight: '700',
                              color: isRewarded ? '#16A34A' : '#9CA3AF',
                              marginTop: 3,
                            }}
                          >
                            3. 50 Coins
                          </Text>
                        </View>
                      </View>

                      {/* Explicit Pending Status Banner */}
                      <View
                        style={{
                          marginTop: 8,
                          paddingVertical: 6,
                          paddingHorizontal: 8,
                          borderRadius: 8,
                          backgroundColor: isRewarded ? '#F0FDF4' : isUnderReview ? '#EFF6FF' : '#FFFBEB',
                          flexDirection: 'row',
                          alignItems: 'center',
                        }}
                      >
                        {isRewarded ? (
                          <CheckCircle2 size={12} color="#16A34A" />
                        ) : isUnderReview ? (
                          <ShieldCheck size={12} color="#2563EB" />
                        ) : (
                          <Clock size={12} color="#D97706" />
                        )}
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '600',
                            marginLeft: 6,
                            flex: 1,
                            color: isRewarded ? '#15803D' : isUnderReview ? '#1D4ED8' : '#B45309',
                          }}
                        >
                          {isRewarded
                            ? `Completed • Total orders of ₹${friend.cumulativeSpent || friend.qualifyingOrderAmount || 499} delivered, 50 Coins credited!`
                            : isUnderReview
                            ? 'Order placed! Waiting for delivery confirmation.'
                            : friend.cumulativeSpent && friend.cumulativeSpent > 0
                            ? `Pending • Ordered ₹${friend.cumulativeSpent} / ₹499 (₹${Math.max(0, 499 - friend.cumulativeSpent)} more needed for 50 Coins)`
                            : 'Pending: Friend needs orders totaling min ₹499'}
                        </Text>
                      </View>
                    </View>
                  ) : (
                    <View style={{ marginTop: 8, paddingVertical: 6, paddingHorizontal: 8, borderRadius: 8, backgroundColor: '#F3F4F6', flexDirection: 'row', alignItems: 'center' }}>
                      <Info size={12} color="#6B7280" />
                      <Text style={{ fontSize: 11, color: '#6B7280', marginLeft: 6 }}>
                        Order was cancelled or did not meet referral criteria.
                      </Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}

        {/* --- 4. REFERRAL POLICY INFO BANNER --- */}
        <View
          style={{
            backgroundColor: '#FFF1F2',
            borderWidth: 1,
            borderColor: '#FFE4E6',
            borderRadius: 16,
            padding: 16,
            marginTop: 24,
            flexDirection: 'row',
            alignItems: 'flex-start',
          }}
        >
          <Info size={18} color="#b91c1c" style={{ marginTop: 2 }} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: '#880826', marginBottom: 4 }}>
              Referral Reward Rules
            </Text>
            <Text style={{ fontSize: 11, color: '#4B5563', lineHeight: 18 }}>
              • Coins are automatically credited once your friend's total orders reach at least ₹499.{'\n'}
              • Wallet coins are valid for 30 days and can be used on your next delicious order.{'\n'}
              • Earn 50 Coins for every successful referral!
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

export default ReferralHistoryScreen;
