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
      const code = data?.referralCode || '';
      const link = `https://www.bumbaskitchen.app/refer?code=${code}`;
      const message = `Hey! Order delicious food from Bumba's Kitchen! 🍲 Use my referral code *${code}* during signup and get 50 Coins in your wallet on your 1st order over ₹499! Download here: ${link}`;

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
                Unlimited Invites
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

          {/* Unlimited Info Row */}
          <View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(255, 255, 255, 0.15)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Sparkles size={14} color="#fef08a" />
              <Text style={{ color: 'rgba(255, 255, 255, 0.9)', fontSize: 11, fontWeight: '600', marginLeft: 6 }}>
                Unlimited Referrals Active
              </Text>
            </View>
            <Text style={{ color: '#fef08a', fontWeight: '700', fontSize: 11 }}>
              50 Coins per friend
            </Text>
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
                ? 'Share your referral code with your friends and earn 50 Coins on their first delivered order of ₹499+!'
                : activeTab === 'completed'
                ? 'Once your referred friends complete their first order of ₹499+, they will appear here.'
                : 'All your invited friends have completed their first orders!'}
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
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    {/* Left: Avatar + Friend Info */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, paddingRight: 12 }}>
                      <View
                        style={{
                          height: 44,
                          width: 44,
                          borderRadius: 22,
                          backgroundColor: '#FFF1F2',
                          borderWidth: 1,
                          borderColor: '#FFE4E6',
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginRight: 12,
                        }}
                      >
                        <Text style={{ color: '#9F1239', fontWeight: '900', fontSize: 16 }}>
                          {initial}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: '#111827' }} numberOfLines={1}>
                          {friend.name}
                        </Text>
                        <Text style={{ fontSize: 12, color: '#6B7280', fontWeight: '500', marginTop: 2 }}>
                          {friend.phoneMasked}
                        </Text>
                      </View>
                    </View>

                    {/* Right: Status Pill */}
                    <View>
                      {isRewarded ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#BBF7D0', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999 }}>
                          <CheckCircle2 size={12} color="#16a34a" />
                          <Text style={{ fontSize: 11, fontWeight: '700', color: '#15803D', marginLeft: 4 }}>
                            +{friend.coinsEarned || 50} Coins
                          </Text>
                        </View>
                      ) : isUnderReview ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999 }}>
                          <ShieldCheck size={12} color="#2563eb" />
                          <Text style={{ fontSize: 11, fontWeight: '700', color: '#1D4ED8', marginLeft: 4 }}>
                            In Review
                          </Text>
                        </View>
                      ) : isRejected ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#F3F4F6', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999 }}>
                          <Text style={{ fontSize: 11, fontWeight: '500', color: '#6B7280' }}>
                            Not Eligible
                          </Text>
                        </View>
                      ) : (
                        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999 }}>
                          <Clock size={12} color="#d97706" />
                          <Text style={{ fontSize: 11, fontWeight: '700', color: '#B45309', marginLeft: 4 }}>
                            Waiting Order
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>

                  {/* Bottom Meta row: Date + Qualifying note */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#F9FAFB' }}>
                    <Text style={{ fontSize: 11, color: '#9CA3AF' }}>
                      {formattedDate ? `Joined: ${formattedDate}` : 'Recently joined'}
                    </Text>

                    {isRewarded && friend.qualifyingOrderAmount ? (
                      <Text style={{ fontSize: 11, fontWeight: '600', color: '#4B5563' }}>
                        Order Value: ₹{friend.qualifyingOrderAmount}
                      </Text>
                    ) : !isRewarded && !isRejected ? (
                      <Text style={{ fontSize: 11, color: '#D97706', fontWeight: '500' }}>
                        Min order ₹499 needed
                      </Text>
                    ) : null}
                  </View>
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
              • Coins are automatically credited once your friend's first order of at least ₹499 is delivered.{'\n'}
              • Wallet coins are valid for 30 days and can be used on your next delicious order.{'\n'}
              • Refer unlimited friends and earn 50 Coins for every successful referral!
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

export default ReferralHistoryScreen;
