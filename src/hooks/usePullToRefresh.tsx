import React, { useCallback, useRef, useState } from 'react';
import { RefreshControl } from 'react-native';
import { useApp } from '../context/AppContext';
import { useTheme } from '../theme/ThemeContext';

/**
 * Shared pull-to-refresh hook providing a theme-matched RefreshControl
 * for all ScrollView and FlatList screens across Anosh.
 */
export function usePullToRefresh(onAfterRefresh?: () => void) {
  const { refreshData } = useApp();
  const { colors } = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const activeRef = useRef(false);

  const onRefresh = useCallback(async () => {
    if (activeRef.current) return;
    activeRef.current = true;
    setRefreshing(true);
    try {
      await refreshData();
      onAfterRefresh?.();
    } finally {
      activeRef.current = false;
      setRefreshing(false);
    }
  }, [refreshData, onAfterRefresh]);

  const refreshControl = (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={onRefresh}
      tintColor={colors.primary}
      colors={[colors.primary, colors.skyBlue]}
      progressBackgroundColor={colors.surface}
    />
  );

  return { refreshing, onRefresh, refreshControl };
}
