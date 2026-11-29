import { useAlert } from '@/shared/components/ui';
import { useAuthStore } from '@/shared/store/authStore';
import { useNotificationStore } from '@/shared/store/notificationStore';
import { handleNotificationNavigation, isAdminNotification } from '@/shared/utils/notificationRouter';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import LottieView from 'lottie-react-native';
import { ArrowLeft, Bell, BellRing, ChevronRight, Clock, Gift, ShoppingBag, Trash2, Wallet } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, Switch, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://www.bumbaskitchen.me/api';

interface NotificationItem {
  _id: string;
  title: string;
  body?: string;
  message?: string;
  createdAt: string;
  isRead: boolean;
  link?: string;
  url?: string;
}

export default function NotificationsScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { setHasUnread } = useNotificationStore();
  const { showAlert } = useAlert();

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [notifEnabled, setNotifEnabled] = useState(false);

  // Check current notification permission status
  useEffect(() => {
    Notifications.getPermissionsAsync().then(({ status }) => {
      setNotifEnabled(status === 'granted');
    });
  }, []);

  const handleNotifToggle = async (value: boolean) => {
    if (value) {
      const { status } = await Notifications.requestPermissionsAsync();
      setNotifEnabled(status === 'granted');
      if (status !== 'granted') {
        showAlert({
          title: 'Permission Denied',
          message: 'Please enable notifications from your device settings to receive alerts.',
          confirmText: 'OK',
          confirmButtonStyle: 'default',
        });
      }
    } else {
      showAlert({
        title: 'Turn Off Notifications',
        message: 'To disable notifications, please go to your device Settings and turn off notifications for this app.',
        confirmText: 'OK',
        confirmButtonStyle: 'default',
      });
    }
  };

  const fetchNotifications = async (showRefresh = false) => {
    if (!user) {
      setIsLoading(false);
      return;
    }

    if (showRefresh) setIsRefreshing(true);

    try {
      // Note: We removed auto-mark from the backend API.
      const res = await fetch(`${API_URL}/notifications/history`);
      const data = await res.json();

      if (data.success) {
        const fetchedNotifs = data.notifications || [];

        // Filter out admin notifications in customer app
        const customerOnly = fetchedNotifs.filter((n: any) => !isAdminNotification(n));
        setNotifications(customerOnly.map((n: NotificationItem) => ({ ...n, isRead: true })));

        // Auto mark all as read silently on page enter
        if (customerOnly.some((n: NotificationItem) => !n.isRead)) {
          fetch(`${API_URL}/notifications/mark-read`, { method: 'PATCH' }).catch(() => { });
        }
        setHasUnread(false);
      }
    } catch (error) {
      console.log('Error fetching notifications:', error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const formatDate = (dateString: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '';

    const now = new Date();
    const isToday =
      date.getDate() === now.getDate() &&
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear();

    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const isYesterday =
      date.getDate() === yesterday.getDate() &&
      date.getMonth() === yesterday.getMonth() &&
      date.getFullYear() === yesterday.getFullYear();

    const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (isToday) return `Today, ${timeStr}`;
    if (isYesterday) return `Yesterday, ${timeStr}`;

    const day = date.getDate();
    const month = date.toLocaleDateString('en-US', { month: 'short' });
    const isCurrentYear = date.getFullYear() === now.getFullYear();

    if (isCurrentYear) return `${day} ${month}, ${timeStr}`;
    return `${day} ${month} ${date.getFullYear()}, ${timeStr}`;
  };

  const confirmClearAll = () => {
    showAlert({
      title: 'Clear All Notifications?',
      message: 'Are you sure you want to delete all notifications? This action cannot be undone.',
      confirmText: 'Clear All',
      cancelText: 'Cancel',
      confirmButtonStyle: 'destructive',
      onConfirm: async () => {
        try {
          const res = await fetch(`${API_URL}/notifications/delete`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ clearAll: true })
          });
          if (res.ok) {
            setNotifications([]);
            setHasUnread(false);
          }
        } catch (e) {
          console.log('Error clearing notifications', e);
        }
      }
    });
  };

  const getNotificationIcon = (title: string) => {
    const t = title.toLowerCase();
    const color = '#e11d48';
    if (t.includes('order')) return <ShoppingBag size={20} color={color} />;
    if (t.includes('offer') || t.includes('discount') || t.includes('coupon')) return <Gift size={20} color={color} />;
    if (t.includes('wallet') || t.includes('coin')) return <Wallet size={20} color={color} />;
    return <BellRing size={20} color={color} />;
  };

  const renderItem = ({ item }: { item: NotificationItem }) => {
    const targetLink = item.link || item.url || (item as any).link;
    const bodyText = item.body || item.message;

    return (
      <View className="mb-3">
        <TouchableOpacity
          activeOpacity={targetLink ? 0.7 : 1}
          onPress={() => {
            if (targetLink) {
              handleNotificationNavigation(targetLink, router);
            }
          }}
          className="p-4 rounded-3xl border bg-white border-gray-100 shadow-sm"
        >
          <View className="flex-row items-start">
            <View className="h-12 w-12 rounded-full items-center justify-center mr-3 bg-red-50">
              {getNotificationIcon(item.title)}
            </View>
            <View className="flex-1">
              <Text className="font-extrabold font-sans text-[15px] mb-1 text-gray-900">
                {item.title}
              </Text>
              {bodyText ? (
                <Text className="text-gray-500 font-sans text-sm leading-5 mb-2.5 pr-2">
                  {bodyText}
                </Text>
              ) : null}

              <View className="flex-row items-center">
                <Clock size={12} color="#9ca3af" />
                <Text className="text-gray-400 text-xs font-sans ml-1.5 font-medium tracking-wide">
                  {formatDate(item.createdAt)}
                </Text>
              </View>
            </View>
            {targetLink && (
              <View className="self-center ml-2 p-1">
                <ChevronRight size={18} color="#9ca3af" />
              </View>
            )}
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top']}>
      <View className="flex-1 bg-gray-50">
        {/* Header */}
        <View className="flex-row items-center justify-between px-4 py-3 bg-white border-b border-gray-100">
          <View className="flex-row items-center">
            <TouchableOpacity
              onPress={() => router.back()}
              className="h-10 w-10 items-center justify-center rounded-full bg-gray-50 mr-2"
            >
              <ArrowLeft size={22} color="#111827" />
            </TouchableOpacity>
            <Text className="text-lg font-bold text-gray-900 font-sans">Notifications</Text>
          </View>

          <View className="flex-row items-center gap-2">
            <Switch
              value={notifEnabled}
              onValueChange={handleNotifToggle}
              trackColor={{ false: '#e5e7eb', true: '#fca5a5' }}
              thumbColor={notifEnabled ? '#e11d48' : '#9ca3af'}
            />
            {notifications.length > 0 && (
              <TouchableOpacity onPress={confirmClearAll} className="h-10 w-10 items-center justify-center rounded-full bg-red-50">
                <Trash2 size={20} color="#ef4444" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Content */}
        {isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color="#e11d48" />
          </View>
        ) : !user ? (
          <View className="flex-1 items-center justify-center px-6">
            <View className="h-24 w-24 bg-red-50 rounded-full items-center justify-center mb-6">
              <Bell size={40} color="#e11d48" />
            </View>
            <Text className="text-xl font-bold text-gray-900 font-sans mb-2 text-center">Login Required</Text>
            <Text className="text-gray-500 font-sans text-center mb-6 leading-relaxed">
              Please log in to view your notifications and stay updated with your orders.
            </Text>
            <TouchableOpacity
              onPress={() => router.push('/(auth)/login')}
              className="w-full bg-primary h-14 rounded-2xl items-center justify-center"
            >
              <Text className="text-white font-bold text-lg font-sans">Login Now</Text>
            </TouchableOpacity>
          </View>
        ) : notifications.length === 0 ? (
          <View className="flex-1 items-center justify-center px-8 -mt-24">
            <LottieView
              source={require('../../../../assets/animations/No-Item-Found.json')}
              autoPlay
              loop
              style={{ width: 350, height: 350 }}
              resizeMode="contain"
            />
            <Text className="text-2xl font-extrabold text-gray-900 font-sans mt-2 mb-3 text-center">All caught up!</Text>
            <Text className="text-gray-500 font-sans text-center leading-relaxed text-[15px]">
              You don't have any notifications right now. When you get updates on your orders or special offers, you'll find them here.
            </Text>
          </View>
        ) : (
          <FlatList
            data={notifications}
            renderItem={renderItem}
            keyExtractor={(item) => item._id}
            contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={() => fetchNotifications(true)}
                tintColor="#e11d48"
                colors={['#e11d48']}
              />
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}
