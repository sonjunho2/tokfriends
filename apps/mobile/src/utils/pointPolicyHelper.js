// apps/mobile/src/utils/pointPolicyHelper.js
import { Alert } from 'react-native';
import { apiClient } from '../api/client';

/**
 * 액션별 꿀떡 소모 정책을 확인하고,
 * 포인트가 필요한 경우 사용자에게 확인 안내창을 띄워 승인 시에만 작업을 진행합니다.
 * 포인트가 부족할 경우 상점(Shop) 화면으로 이동할 수 있는 옵션을 제공합니다.
 *
 * @param {Object} options
 * @param {'chatRoomCreate' | 'chatRoomJoin' | 'directMessageRequest' | 'liveRoomCreate' | 'liveRoomJoin'} options.actionType
 * @param {string} options.actionName 사용자에게 노출할 기능명 (예: '1:1 채팅방 개설')
 * @param {Object} options.navigation React Navigation 객체 (Shop 이동용)
 * @param {Function} options.onConfirm 포인트 차감 확인 시 실행할 콜백
 */
export async function checkAndConfirmActionPoint({
  actionType,
  actionName,
  overrideAmount,
  navigation,
  onConfirm,
}) {
  try {
    // 1. 방 개설자가 설정한 참여 비용(overrideAmount)이 있는 경우 우선 적용
    let requiredAmount = 0;
    if (overrideAmount !== undefined && overrideAmount !== null) {
      requiredAmount = Math.max(0, Number(overrideAmount) || 0);
      // 참여 비용이 0 꿀떡(무료)이면 즉시 진행
      if (requiredAmount <= 0) {
        if (typeof onConfirm === 'function') {
          onConfirm();
        }
        return;
      }
    } else {
      // 2. 방 개설 비용 등 관리자 기본 정책 적용
      const policy = await apiClient.getActionPointPolicy();
      const actionConfig = policy?.[actionType];

      // 꿀떡 소모가 비활성화되어 있거나 0개인 경우 즉시 진행
      if (!actionConfig || !actionConfig.enabled || actionConfig.amount <= 0) {
        if (typeof onConfirm === 'function') {
          onConfirm();
        }
        return;
      }

      requiredAmount = Number(actionConfig.amount) || 0;
    }

    // 현재 보유 포인트 잔액 조회
    let currentBalance = 0;
    try {
      const balanceRes = await apiClient.getPointBalance();
      currentBalance = Number(balanceRes?.balance ?? 0);
    } catch {
      currentBalance = 0;
    }

    // 잔액 부족 안내
    if (currentBalance < requiredAmount) {
      Alert.alert(
        '꿀떡 부족',
        `${actionName}을(를) 진행하려면 ${requiredAmount.toLocaleString()} 꿀떡이 필요합니다.\n\n현재 보유: ${currentBalance.toLocaleString()} 꿀떡\n부족한 꿀떡: ${(requiredAmount - currentBalance).toLocaleString()} 꿀떡\n\n꿀떡 충전소로 이동하시겠습니까?`,
        [
          { text: '취소', style: 'cancel' },
          {
            text: '충전하러 가기',
            onPress: () => {
              if (navigation && typeof navigation.navigate === 'function') {
                navigation.navigate('Shop');
              }
            },
          },
        ]
      );
      return;
    }

    // 잔액 충분 - 소모 확인 안내창
    const remainingAfter = currentBalance - requiredAmount;
    Alert.alert(
      `${actionName} 안내`,
      `${actionName} 시 ${requiredAmount.toLocaleString()} 꿀떡이 소모됩니다.\n(현재 보유:  꿀떡 →  꿀떡)\n\n계속 진행하시겠습니까?`,
      [
        { text: '취소', style: 'cancel' },
        {
          text: '확인',
          onPress: () => {
            if (typeof onConfirm === 'function') {
              onConfirm();
            }
          },
        },
      ]
    );
  } catch (error) {
    // 정책 확인 중 예기치 못한 에러 발생 시 사용자 작업 차단 방지 위해 기존 플로우 진행
    if (typeof onConfirm === 'function') {
      onConfirm();
    }
  }
}

/**
 * 3원화 꿀떡 잔액 표준 파서
 * (무료 꿀떡: 기프티콘 교환 가능 / 유료 꿀떡: 선물·아이템 전용 / 수익 꿀떡: 승인 파트너 출금 전용)
 */
export function extractHoneyBreakdown(walletOrUser) {
  const src = walletOrUser || {};
  const totalUsable = Number(
    src.pointBalance ?? src.pointsBalance ?? src.spendableBalance ?? src.balance ?? 0,
  );
  const freeHoneyBalance = Number(src.freeHoneyBalance ?? 0);
  const paidHoneyBalance =
    src.paidHoneyBalance !== undefined && src.paidHoneyBalance !== null
      ? Number(src.paidHoneyBalance)
      : Math.max(0, totalUsable - freeHoneyBalance);
  const earnedHoneyBalance = Number(src.earnedHoneyBalance ?? src.redeemableBalance ?? 0);
  const expiringSoonAmount = Number(src.expiringSoonAmount ?? 0);
  const expiringAt = src.expiringAt || null;
  const partnerStatus = src.partnerStatus || 'NONE';

  return {
    totalUsable: Math.max(0, totalUsable || freeHoneyBalance + paidHoneyBalance),
    freeHoneyBalance: Math.max(0, freeHoneyBalance),
    paidHoneyBalance: Math.max(0, paidHoneyBalance),
    earnedHoneyBalance: Math.max(0, earnedHoneyBalance),
    expiringSoonAmount: Math.max(0, expiringSoonAmount),
    expiringAt,
    partnerStatus,
  };
}

