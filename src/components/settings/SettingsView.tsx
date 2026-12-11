// 設定・データ管理画面コンポーネント (目標設定、科目マスタCRUD、試験日管理、JSONエクスポート/インポート/初期化)
import React, { useState, useRef, useEffect } from 'react';
import { useAppStore } from '../../store/useAppStore';
import type { Subject, Exam, AppDataBackup } from '../../types';
import { formatMinutesJapanese, formatMinutesHours, formatDateKey } from '../../utils/date';
import {
  firebaseConfigSource,
  activeProjectId,
  parseFirebaseConfigText,
  saveCustomFirebaseConfig,
  clearCustomFirebaseConfig,
} from '../../services/firebase';
import { 
  Settings as SettingsIcon, 
  BookOpen, 
  Target, 
  Download, 
  Upload, 
  Plus, 
  Edit3, 
  Trash2, 
  Archive, 
  Check, 
  AlertTriangle,
  FileCheck,
  Calendar,
  Cloud,
  CloudCheck,
  LogIn,
  LogOut,
  KeyRound,
  Link2,
  Copy,
  RefreshCw
} from 'lucide-react';
import { buildMuseLinkUrl } from '../../services/museSummary';
import { NumericInput } from '../common/NumericInput';

const COLOR_PRESETS = [
  '#2563EB', '#3B82F6', '#0284C7', '#0D9488', '#10B981', 
  '#16A34A', '#84CC16', '#EAB308', '#F59E0B', '#EA580C', 
  '#EF4444', '#E11D48', '#EC4899', '#D946EF', '#8B5CF6', 
  '#6366F1', '#475569'
];

interface SettingsViewProps {
  initialTab?: 'goals' | 'subjects' | 'exams' | 'backup';
}

export const SettingsView: React.FC<SettingsViewProps> = ({ initialTab = 'goals' }) => {
  const {
    settings,
    updateSettings,
    subjects,
    addSubject,
    updateSubject,
    deleteSubject,
    exams,
    addExam,
    updateExam,
    deleteExam,
    setPrimaryExam,
    addSampleExams,
    exportBackupData,
    importBackupData,
    resetAllData,
    isFirebaseConfigured,
    currentUser,
    syncStatus,
    loginWithGoogle,
    logoutUser,
    enableMuseLink,
    reissueMuseLink,
    disableMuseLink,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<'goals' | 'subjects' | 'exams' | 'backup'>(initialTab);
  const [firebaseConfigInput, setFirebaseConfigInput] = useState('');
  const [saveToast, setSaveToast] = useState('');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const showToast = (msg: string) => {
    setSaveToast(msg);
    setTimeout(() => setSaveToast(''), 3000);
  };

  // Muse連携（読み取り専用API）
  const [museLinkBusy, setMuseLinkBusy] = useState(false);
  const museLink = settings.museLink;
  const museLinkEnabled = Boolean(museLink?.enabled && museLink.shareId);
  const museLinkUrl = museLinkEnabled ? buildMuseLinkUrl(museLink!.shareId) : '';

  const runMuseLinkAction = async (action: () => Promise<void>, successMsg: string) => {
    setMuseLinkBusy(true);
    try {
      await action();
      showToast(successMsg);
    } catch (err) {
      console.error('Muse連携操作失敗:', err);
      alert('Muse連携の操作に失敗しました。ログイン状態とFirestoreルールの設定を確認してください。');
    } finally {
      setMuseLinkBusy(false);
    }
  };

  const handleCopyMuseLinkUrl = async () => {
    try {
      await navigator.clipboard.writeText(museLinkUrl);
      showToast('連携URLをコピーしました');
    } catch {
      alert('コピーに失敗しました。URLを選択して手動でコピーしてください。');
    }
  };

  // 1. 科目追加・編集ステート
  const [isSubjectModalOpen, setIsSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [subName, setSubName] = useState('');
  const [subShortName, setSubShortName] = useState('');
  const [subColor, setSubColor] = useState('#2563EB');
  const [subTargetHours, setSubTargetHours] = useState(300);

  const handleOpenSubjectModal = (s?: Subject) => {
    if (s) {
      setEditingSubject(s);
      setSubName(s.name);
      setSubShortName(s.shortName);
      setSubColor(s.color);
      setSubTargetHours(Math.round(s.targetTotalMinutes / 60));
    } else {
      setEditingSubject(null);
      setSubName('');
      setSubShortName('');
      setSubColor('#2563EB');
      setSubTargetHours(300);
    }
    setIsSubjectModalOpen(true);
  };

  const handleSaveSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim()) return;

    if (editingSubject) {
      updateSubject(editingSubject.id, {
        name: subName.trim(),
        shortName: subShortName.trim() || subName.trim().slice(0, 4),
        color: subColor,
        targetTotalMinutes: subTargetHours * 60,
      });
      showToast('科目を更新しました');
    } else {
      addSubject({
        name: subName.trim(),
        shortName: subShortName.trim() || subName.trim().slice(0, 4),
        color: subColor,
        targetTotalMinutes: subTargetHours * 60,
        sortOrder: subjects.length + 1,
        isArchived: false,
      });
      showToast('新しい科目を追加しました');
    }
    setEditingSubject(null);
    setSubName('');
    setIsSubjectModalOpen(false);
  };

  // 2. 試験日追加・編集ステート
  const [isExamModalOpen, setIsExamModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [examName, setExamName] = useState('');
  const [examDate, setExamDate] = useState('');
  const [examTargetHours, setExamTargetHours] = useState(2000);
  const [examIsPrimary, setExamIsPrimary] = useState(false);

  const handleOpenExamModal = (e?: Exam) => {
    if (e) {
      setEditingExam(e);
      setExamName(e.name);
      setExamDate(e.examDate);
      setExamTargetHours(Math.round(e.targetTotalMinutes / 60));
      setExamIsPrimary(e.isPrimary);
    } else {
      setEditingExam(null);
      setExamName('');
      setExamDate(formatDateKey(new Date()));
      setExamTargetHours(2000);
      setExamIsPrimary(exams.length === 0);
    }
    setIsExamModalOpen(true);
  };

  const handleSaveExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!examName.trim() || !examDate) return;

    if (editingExam) {
      updateExam(editingExam.id, {
        name: examName.trim(),
        examDate,
        targetTotalMinutes: examTargetHours * 60,
        isPrimary: examIsPrimary,
      });
      showToast('試験日を更新しました');
    } else {
      addExam({
        name: examName.trim(),
        examDate,
        targetTotalMinutes: examTargetHours * 60,
        isPrimary: examIsPrimary,
      });
      showToast('試験日を追加しました');
    }
    setEditingExam(null);
    setExamName('');
    setIsExamModalOpen(false);
  };

  // 3. エクスポート処理
  const handleExport = () => {
    const data = exportBackupData();
    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStr = formatDateKey(new Date()).replace(/-/g, '');
    a.href = url;
    a.download = `cpa-study-backup-${dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('JSONバックアップをダウンロードしました');
  };

  // 4. インポート処理（プレビュー機能付き）
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importPreviewData, setImportPreviewData] = useState<AppDataBackup | null>(null);
  const [importMode, setImportMode] = useState<'overwrite' | 'merge'>('overwrite');

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = event => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed.schemaVersion !== '1.0.0') {
          alert('対応していないスキーマバージョンまたはデータ形式です。');
          return;
        }
        setImportPreviewData(parsed);
      } catch (err) {
        alert('JSONファイルの読み込みに失敗しました。正しいJSONファイルか確認してください。');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmImport = () => {
    if (!importPreviewData) return;
    const res = importBackupData(importPreviewData, importMode);
    if (res.success) {
      showToast(res.message);
      setImportPreviewData(null);
    } else {
      alert(res.message);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {saveToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white text-sm font-semibold px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2 animate-bounce">
          <Check className="w-4 h-4 text-emerald-400" />
          {saveToast}
        </div>
      )}

      {importPreviewData && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center gap-3 text-blue-600">
              <FileCheck className="w-6 h-6" />
              <h3 className="text-lg font-bold">バックアップデータの復元</h3>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-2">
              <p><strong>エクスポート日時:</strong> {importPreviewData.exportedAt}</p>
              <p><strong>科目マスタ件数:</strong> {importPreviewData.subjects?.length || 0} 件</p>
              <p><strong>学習ログ件数:</strong> {importPreviewData.studyLogs?.length || 0} 件</p>
              <p><strong>予定件数:</strong> {importPreviewData.events?.length || 0} 件</p>
              <p><strong>試験日設定件数:</strong> {importPreviewData.exams?.length || 0} 件</p>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-700 block">反映モードを選択:</span>
              <label className="flex items-center gap-2 text-sm text-slate-700 p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
                <input
                  type="radio"
                  name="importMode"
                  checked={importMode === 'overwrite'}
                  onChange={() => setImportMode('overwrite')}
                  className="text-blue-600"
                />
                <div>
                  <strong className="block">全上書き（Overwrite）</strong>
                  <span className="text-xs text-slate-500">現在のデータを破棄し、バックアップファイルの内容で完全に置き換えます。</span>
                </div>
              </label>

              <label className="flex items-center gap-2 text-sm text-slate-700 p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
                <input
                  type="radio"
                  name="importMode"
                  checked={importMode === 'merge'}
                  onChange={() => setImportMode('merge')}
                  className="text-blue-600"
                />
                <div>
                  <strong className="block">マージ（Merge）</strong>
                  <span className="text-xs text-slate-500">現在のデータを維持したまま、重複しないレコードを追加・更新します。</span>
                </div>
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => setImportPreviewData(null)}
                className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg transition"
              >
                キャンセル
              </button>
              <button
                onClick={handleConfirmImport}
                className="px-5 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg shadow-sm transition"
              >
                インポートを実行
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <SettingsIcon className="w-6 h-6 text-blue-600" />
          <h2 className="text-xl sm:text-2xl font-black text-slate-800">
            設定・データ管理
          </h2>
        </div>
      </div>

      <div className="flex border-b border-slate-200 bg-white rounded-xl p-1 shadow-sm text-xs sm:text-sm font-semibold">
        <button
          onClick={() => setActiveTab('goals')}
          className={`flex-1 py-2.5 text-center rounded-lg transition ${
            activeTab === 'goals' ? 'bg-blue-50 text-blue-700 font-bold' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          目標・ストリーク
        </button>
        <button
          onClick={() => setActiveTab('subjects')}
          className={`flex-1 py-2.5 text-center rounded-lg transition ${
            activeTab === 'subjects' ? 'bg-blue-50 text-blue-700 font-bold' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          科目マスタ
        </button>
        <button
          onClick={() => setActiveTab('exams')}
          className={`flex-1 py-2.5 text-center rounded-lg transition ${
            activeTab === 'exams' ? 'bg-blue-50 text-blue-700 font-bold' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          試験日設定
        </button>
        <button
          onClick={() => setActiveTab('backup')}
          className={`flex-1 py-2.5 text-center rounded-lg transition ${
            activeTab === 'backup' ? 'bg-blue-50 text-blue-700 font-bold' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          クラウド同期・バックアップ
        </button>
      </div>

      {activeTab === 'goals' && (
        <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-slate-200 space-y-6">
          <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <Target className="w-5 h-5 text-blue-600" />
            1日の学習目標時間・カレンダー設定
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                平日目標時間（分）
              </label>
              <div className="flex items-center gap-2">
                <NumericInput
                  min={0}
                  max={1440}
                  fallbackValue={180}
                  value={settings.goals.weekdayTargetMinutes}
                  onChange={val => updateSettings(prev => ({
                    ...prev,
                    goals: { ...prev.goals, weekdayTargetMinutes: val }
                  }))}
                  className="w-full text-base font-bold border border-slate-300 rounded-lg px-3 py-2 bg-white"
                />
                <span className="text-sm text-slate-600 whitespace-nowrap">
                  = {formatMinutesJapanese(settings.goals.weekdayTargetMinutes)}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">月曜〜金曜（祝日除く）に適用されます</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                休日・祝日目標時間（分）
              </label>
              <div className="flex items-center gap-2">
                <NumericInput
                  min={0}
                  max={1440}
                  fallbackValue={600}
                  value={settings.goals.weekendHolidayTargetMinutes}
                  onChange={val => updateSettings(prev => ({
                    ...prev,
                    goals: { ...prev.goals, weekendHolidayTargetMinutes: val }
                  }))}
                  className="w-full text-base font-bold border border-slate-300 rounded-lg px-3 py-2 bg-white"
                />
                <span className="text-sm text-slate-600 whitespace-nowrap">
                  = {formatMinutesJapanese(settings.goals.weekendHolidayTargetMinutes)}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">土曜・日曜・日本の祝日に自動適用されます</p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <label className="block text-xs font-semibold text-slate-500 mb-1.5">
              週の始まりの曜日
            </label>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="radio"
                  name="weekStartsOn"
                  checked={settings.goals.weekStartsOn === 1}
                  onChange={() => updateSettings(prev => ({
                    ...prev,
                    goals: { ...prev.goals, weekStartsOn: 1 }
                  }))}
                  className="text-blue-600"
                />
                月曜日始まり（推奨）
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="radio"
                  name="weekStartsOn"
                  checked={settings.goals.weekStartsOn === 0}
                  onChange={() => updateSettings(prev => ({
                    ...prev,
                    goals: { ...prev.goals, weekStartsOn: 0 }
                  }))}
                  className="text-blue-600"
                />
                日曜日始まり
              </label>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-3">
            <h4 className="text-sm font-bold text-slate-800">
              連続学習日数（ストリーク）の達成条件
            </h4>

            <div className="space-y-3">
              <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                <input
                  type="radio"
                  name="streak_type"
                  checked={settings.goals.streakRule.type === 'min_minutes'}
                  onChange={() => updateSettings(prev => ({
                    ...prev,
                    goals: {
                      ...prev.goals,
                      streakRule: { ...prev.goals.streakRule, type: 'min_minutes' }
                    }
                  }))}
                  className="text-blue-600 mt-1"
                />
                <div className="text-sm flex-1 space-y-1">
                  <span className="font-semibold text-slate-800">パターンA：1日の学習時間が一定分以上で達成</span>
                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-xs text-slate-500">基準分:</span>
                    <NumericInput
                      min={1}
                      max={480}
                      fallbackValue={30}
                      value={settings.goals.streakRule.minMinutes}
                      onChange={val => updateSettings(prev => ({
                        ...prev,
                        goals: {
                          ...prev.goals,
                          streakRule: {
                            ...prev.goals.streakRule,
                            minMinutes: val
                          }
                        }
                      }))}
                      className="w-24 text-xs font-bold border border-slate-300 rounded px-2 py-1 bg-white"
                    />
                    <span className="text-xs text-slate-600">分以上（例: 30分）</span>
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                <input
                  type="radio"
                  name="streak_type"
                  checked={settings.goals.streakRule.type === 'target_ratio'}
                  onChange={() => updateSettings(prev => ({
                    ...prev,
                    goals: {
                      ...prev.goals,
                      streakRule: { ...prev.goals.streakRule, type: 'target_ratio' }
                    }
                  }))}
                  className="text-blue-600 mt-1"
                />
                <div className="text-sm flex-1 space-y-1">
                  <span className="font-semibold text-slate-800">パターンB：その日の目標時間に対する達成率で判定</span>
                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-xs text-slate-500">目標の:</span>
                    <NumericInput
                      min={10}
                      max={100}
                      fallbackValue={50}
                      value={Math.round(settings.goals.streakRule.targetRatio * 100)}
                      onChange={val => updateSettings(prev => ({
                        ...prev,
                        goals: {
                          ...prev.goals,
                          streakRule: {
                            ...prev.goals.streakRule,
                            targetRatio: val / 100
                          }
                        }
                      }))}
                      className="w-24 text-xs font-bold border border-slate-300 rounded px-2 py-1 bg-white"
                    />
                    <span className="text-xs text-slate-600">% 以上達成（例: 50%）</span>
                  </div>
                </div>
              </label>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'subjects' && (
        <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-slate-200 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-blue-600" />
                公認会計士試験 科目マスタ
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                科目の名称、短縮名、テーマカラー、目標総学習時間をカスタマイズできます。
              </p>
            </div>
            <button
              onClick={() => handleOpenSubjectModal()}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              科目を追加
            </button>
          </div>

          {isSubjectModalOpen && (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
              <form onSubmit={handleSaveSubject} className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4">
                <h4 className="text-base font-bold text-slate-800">
                  {editingSubject ? '科目を編集' : '新しい科目を追加'}
                </h4>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">科目名（正式名称）</label>
                  <input
                    type="text"
                    required
                    placeholder="例: 財務会計論（簿記）"
                    value={subName}
                    onChange={e => setSubName(e.target.value)}
                    className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">短縮表示名（グラフ用）</label>
                  <input
                    type="text"
                    required
                    placeholder="例: 財会・簿記"
                    value={subShortName}
                    onChange={e => setSubShortName(e.target.value)}
                    className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">テーマカラー</label>
                  <div className="flex flex-wrap gap-2 mb-2">
                    {COLOR_PRESETS.map(c => (
                      <button
                        type="button"
                        key={c}
                        onClick={() => setSubColor(c)}
                        className={`w-6 h-6 rounded-full transition transform hover:scale-110 ${subColor === c ? 'ring-2 ring-slate-800 ring-offset-2' : ''}`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                  <input
                    type="color"
                    value={subColor}
                    onChange={e => setSubColor(e.target.value)}
                    className="w-full h-8 cursor-pointer rounded border border-slate-200 p-0.5"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">科目別目標総時間（時間単位）</label>
                  <div className="flex items-center gap-2">
                    <NumericInput
                      min={0}
                      fallbackValue={0}
                      value={subTargetHours}
                      onChange={setSubTargetHours}
                      className="w-full text-sm font-bold border border-slate-300 rounded-lg px-3 py-2 bg-white"
                    />
                    <span className="text-xs text-slate-500 whitespace-nowrap">時間</span>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsSubjectModalOpen(false);
                      setEditingSubject(null);
                      setSubName('');
                    }}
                    className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg transition"
                  >
                    キャンセル
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-xs bg-blue-600 text-white font-semibold rounded-lg shadow-sm hover:bg-blue-700 transition"
                  >
                    保存する
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="divide-y divide-slate-100">
            {subjects.map(s => (
              <div key={s.id} className="py-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="w-4 h-4 rounded-full flex-shrink-0" style={{ backgroundColor: s.color }} />
                  <div>
                    <div className="font-semibold text-slate-800 text-sm flex items-center gap-2">
                      {s.name}
                      <span className="text-xs text-slate-400 font-normal">({s.shortName})</span>
                      {s.isArchived && (
                        <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">
                          アーカイブ済み
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      目標総時間: {formatMinutesHours(s.targetTotalMinutes)} ({s.targetTotalMinutes / 60}時間)
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleOpenSubjectModal(s)}
                    className="p-1.5 text-slate-500 hover:text-blue-600 rounded-lg hover:bg-slate-50 transition"
                    title="編集"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => updateSubject(s.id, { isArchived: !s.isArchived })}
                    className={`p-1.5 rounded-lg hover:bg-slate-50 transition ${s.isArchived ? 'text-blue-600' : 'text-slate-400 hover:text-slate-600'}`}
                    title={s.isArchived ? 'アーカイブ解除' : 'アーカイブ（非表示化）'}
                  >
                    <Archive className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      if (confirm(`科目「${s.name}」を削除しますか？\n※過去の学習ログは保持されます。`)) {
                        deleteSubject(s.id);
                      }
                    }}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-50 transition"
                    title="削除"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'exams' && (
        <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-slate-200 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-blue-600" />
                試験日・目標時間設定
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                短答式や論文式の試験日を登録し、メイン目標に指定するとダッシュボード等で逆算指標が表示されます。
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const added = addSampleExams();
                  if (added > 0) {
                    showToast(`${added}件のサンプル試験日（〜2028年度）を追加しました`);
                  } else {
                    showToast('2028年度までのサンプル試験日はすでに登録済みです');
                  }
                }}
                className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition"
              >
                <Plus className="w-3.5 h-3.5" />
                サンプル追加（〜2028年度）
              </button>
              <button
                onClick={() => handleOpenExamModal()}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-sm transition"
              >
                <Plus className="w-4 h-4" />
                試験日を追加
              </button>
            </div>
          </div>

          {isExamModalOpen && (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
              <form onSubmit={handleSaveExam} className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4">
                <h4 className="text-base font-bold text-slate-800">
                  {editingExam ? '試験日を編集' : '新しい試験日を追加'}
                </h4>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">試験名</label>
                  <input
                    type="text"
                    required
                    placeholder="例: 令和9年 第Ⅱ回 短答式試験"
                    value={examName}
                    onChange={e => setExamName(e.target.value)}
                    className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">試験日 (YYYY-MM-DD)</label>
                  <input
                    type="date"
                    required
                    value={examDate}
                    onChange={e => setExamDate(e.target.value)}
                    className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">目標総学習時間（時間単位）</label>
                  <div className="flex items-center gap-2">
                    <NumericInput
                      min={1}
                      fallbackValue={2000}
                      value={examTargetHours}
                      onChange={setExamTargetHours}
                      className="w-full text-sm font-bold border border-slate-300 rounded-lg px-3 py-2 bg-white"
                    />
                    <span className="text-xs text-slate-500 whitespace-nowrap">時間</span>
                  </div>
                  <span className="text-[11px] text-slate-400 block mt-1">目安: 短答 2,000h / 論文 2,800h</span>
                </div>

                <div>
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={examIsPrimary}
                      onChange={e => setExamIsPrimary(e.target.checked)}
                      className="rounded text-blue-600"
                    />
                    メイン目標試験にする（ダッシュボードで逆算表示）
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsExamModalOpen(false);
                      setEditingExam(null);
                      setExamName('');
                    }}
                    className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg transition"
                  >
                    キャンセル
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-xs bg-blue-600 text-white font-semibold rounded-lg shadow-sm hover:bg-blue-700 transition"
                  >
                    保存する
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="space-y-3">
            {[...exams].sort((a, b) => a.examDate.localeCompare(b.examDate)).map(e => (
              <div
                key={e.id}
                className={`p-4 rounded-xl border transition flex items-center justify-between gap-4 ${
                  e.isPrimary ? 'border-blue-300 bg-blue-50/50' : 'border-slate-200 bg-slate-50/40'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    {e.isPrimary && (
                      <span className="text-[10px] font-bold bg-blue-600 text-white px-2 py-0.5 rounded-full">
                        メイン目標
                      </span>
                    )}
                    <h4 className="font-bold text-slate-800 text-sm">{e.name}</h4>
                  </div>
                  <div className="text-xs text-slate-500 mt-1 flex items-center gap-4">
                    <span>試験日: <strong className="text-slate-700">{e.examDate}</strong></span>
                    <span>目標時間: <strong className="text-slate-700">{formatMinutesHours(e.targetTotalMinutes)}</strong></span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {!e.isPrimary && (
                    <button
                      onClick={() => setPrimaryExam(e.id)}
                      className="px-3 py-1 text-xs bg-white hover:bg-slate-100 text-slate-700 font-medium rounded-lg border border-slate-200 transition"
                    >
                      メインにする
                    </button>
                  )}
                  <button
                    onClick={() => handleOpenExamModal(e)}
                    className="p-1.5 text-slate-500 hover:text-blue-600 rounded-lg hover:bg-white transition"
                    title="編集"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      if (confirm(`試験日「${e.name}」を削除しますか？`)) {
                        deleteExam(e.id);
                      }
                    }}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-white transition"
                    title="削除"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'backup' && (
        <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-slate-200 space-y-8">
          {/* クラウドリアルタイム自動同期 */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <Cloud className="w-5 h-5 text-blue-600" />
                端末間 リアルタイム自動データ同期（クラウド同期）
              </h3>
              {isFirebaseConfigured && activeProjectId && (
                <span className="text-[11px] font-mono bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full border border-slate-200">
                  Firebase Project: <strong>{activeProjectId}</strong>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              スマートフォンとPCの両方で同じGoogleアカウントでログインすると、学習ログや予定、目標がCPAアプリ専用のFirebaseクラウドを通じて自動でリアルタイム同期されます。
            </p>

            {!isFirebaseConfigured ? (
              <div className="p-4 sm:p-5 rounded-2xl border border-amber-200 bg-amber-50/70 space-y-4">
                <div className="flex items-start gap-2.5 text-amber-900">
                  <KeyRound className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div className="space-y-1 text-xs">
                    <div className="font-bold text-sm">CPAアプリ専用のFirebaseプロジェクトが未設定です</div>
                    <p className="text-amber-800 leading-relaxed">
                      ギターコードアプリとは別のFirebaseプロジェクトを使うため、現在クラウド同期は無効（端末ローカル保存のみ）になっています。
                      Firebase Consoleで新しくプロジェクトを作成し、発行された <code className="bg-amber-100 px-1 rounded">firebaseConfig</code> を下記に貼り付けるか、コード（<code className="bg-amber-100 px-1 rounded">src/services/firebase.ts</code> / GitHub Secrets）に設定してください。
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700">
                    Firebase 設定スニペット（<code className="text-[11px]">const firebaseConfig = &#123; ... &#125;;</code> または JSON）を貼り付け：
                  </label>
                  <textarea
                    rows={5}
                    value={firebaseConfigInput}
                    onChange={e => setFirebaseConfigInput(e.target.value)}
                    placeholder={`{\n  apiKey: "AIzaSy...",\n  authDomain: "your-cpa-app.firebaseapp.com",\n  projectId: "your-cpa-app",\n  appId: "1:..."\n}`}
                    className="w-full text-xs font-mono border border-amber-300 rounded-xl p-3 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500">
                      ※ この端末のブラウザに保存して即座に接続テストできます（全端末で自動適用するにはコード/GitHub Secretsへの設定を推奨）。
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const parsed = parseFirebaseConfigText(firebaseConfigInput);
                        if (!parsed) {
                          alert('有効な firebaseConfig（apiKey, authDomain, projectId, appId）が読み取れませんでした。');
                          return;
                        }
                        saveCustomFirebaseConfig(parsed);
                        alert(`プロジェクト「${parsed.projectId}」を保存しました。設定を反映するためページを再読み込みします。`);
                        window.location.reload();
                      }}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs shadow-sm transition"
                    >
                      設定を保存して有効化
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="p-4 rounded-xl border border-blue-100 bg-blue-50/50 flex flex-wrap items-center justify-between gap-4">
                  {currentUser ? (
                    <div className="flex items-center gap-3">
                      {currentUser.photoURL ? (
                        <img
                          src={currentUser.photoURL}
                          alt={currentUser.displayName || ''}
                          className="w-10 h-10 rounded-full border border-blue-400"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold">
                          {currentUser.displayName?.charAt(0) || 'U'}
                        </div>
                      )}
                      <div>
                        <div className="font-bold text-slate-800 text-sm flex items-center gap-2">
                          {currentUser.displayName}
                          <span className="text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                            <CloudCheck className="w-3 h-3" />
                            {syncStatus === 'syncing' ? '同期中...' : '自動同期中'}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500">{currentUser.email}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-0.5">
                      <span className="font-bold text-slate-800 text-sm block">未ログイン（端末ローカル保存中）</span>
                      <span className="text-xs text-slate-500 block">Googleでログインすると、スマホ・PC間の自動同期が有効になります。</span>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    {currentUser ? (
                      <button
                        onClick={logoutUser}
                        className="flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 font-semibold rounded-xl text-xs border border-slate-300 transition"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        ログアウト
                      </button>
                    ) : (
                      <button
                        onClick={loginWithGoogle}
                        className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs shadow-sm transition"
                      >
                        <LogIn className="w-4 h-4" />
                        Googleアカウントでログインして自動同期
                      </button>
                    )}
                  </div>
                </div>

                {firebaseConfigSource === 'custom' && (
                  <div className="flex items-center justify-between px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600">
                    <span>ブラウザに保存された個別Firebase設定を使用中（Project: <strong>{activeProjectId}</strong>）</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm('このブラウザに保存したFirebase設定を解除してページを再読み込みしますか？')) {
                          clearCustomFirebaseConfig();
                          window.location.reload();
                        }
                      }}
                      className="text-rose-600 hover:underline font-semibold"
                    >
                      設定を解除
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Muse連携（読み取り専用API） */}
          <div className="pt-6 border-t border-slate-200 space-y-3">
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <Link2 className="w-5 h-5 text-blue-600" />
              Muse連携（読み取り専用API）
            </h3>
            <p className="text-xs text-slate-500">
              学習時間の集計（今日の合計・科目別内訳、直近14日、累計、ストリーク）だけを、
              連携URLを知っている人だけが読み取れる形で公開します。学習ログの詳細や予定は公開されません。
              発行した連携URLをMuseに渡すと、Museが学習時間を自動で取得できるようになります。
              連携URLは鍵と同じ扱いなので、他人には渡さないでください。
            </p>

            {!currentUser ? (
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                <span className="font-bold text-slate-800 text-sm block">未ログインのため利用できません</span>
                <span className="text-xs text-slate-500 block">
                  Muse連携にはGoogleログインが必要です。上の「Googleアカウントでログインして自動同期」からログインしてください。
                </span>
              </div>
            ) : museLinkEnabled ? (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    readOnly
                    value={museLinkUrl}
                    onFocus={e => e.target.select()}
                    className="flex-1 text-xs border border-slate-300 rounded-lg px-3 py-2.5 bg-slate-50 text-slate-700"
                  />
                  <button
                    onClick={handleCopyMuseLinkUrl}
                    className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-xs shadow-sm transition"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    URLをコピー
                  </button>
                </div>
                <p className="text-xs text-slate-500">
                  連携中です。学習記録が更新されるたびに集計も自動で更新されます。
                  再発行すると古いURLは使えなくなります。
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    disabled={museLinkBusy}
                    onClick={() => {
                      if (confirm('連携URLを再発行しますか？\n古いURLは使えなくなります。')) {
                        runMuseLinkAction(reissueMuseLink, '連携URLを再発行しました');
                      }
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-700 font-semibold rounded-xl text-xs border border-slate-300 transition"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    URLを再発行
                  </button>
                  <button
                    disabled={museLinkBusy}
                    onClick={() => {
                      if (confirm('Muse連携を停止しますか？\n連携URLからは集計を取得できなくなります。')) {
                        runMuseLinkAction(disableMuseLink, 'Muse連携を停止しました');
                      }
                    }}
                    className="px-4 py-2 bg-rose-50 hover:bg-rose-100 disabled:opacity-50 text-rose-700 font-semibold rounded-xl text-xs border border-rose-200 transition"
                  >
                    連携を停止
                  </button>
                </div>
              </div>
            ) : (
              <div className="pt-1">
                <button
                  disabled={museLinkBusy}
                  onClick={() => runMuseLinkAction(enableMuseLink, '連携URLを発行しました')}
                  className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold rounded-xl text-sm shadow-sm transition"
                >
                  <Link2 className="w-4 h-4" />
                  連携URLを発行する
                </button>
              </div>
            )}
          </div>

          <div className="pt-6 border-t border-slate-200 space-y-3">
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <Download className="w-5 h-5 text-blue-600" />
              手動データエクスポート（JSONバックアップ）
            </h3>
            <p className="text-xs text-slate-500">
              すべての学習ログ、予定、科目マスタ、試験日、目標設定を単一のJSONファイル（スキーマ v1.0.0）として書き出します。別の端末へのデータ移行や定期バックアップにご活用ください。
            </p>
            <div className="pt-1">
              <button
                onClick={handleExport}
                className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-sm shadow-sm transition"
              >
                <Download className="w-4 h-4" />
                JSONバックアップをダウンロード
              </button>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-200 space-y-3">
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <Upload className="w-5 h-5 text-blue-600" />
              データのインポート（復元・結合）
            </h3>
            <p className="text-xs text-slate-500">
              書き出したJSONバックアップファイルを選択して復元します。インポート前にデータ件数のプレビューが表示され、「全上書き」または「マージ」を選択できます。
            </p>
            <div className="pt-1">
              <input
                type="file"
                ref={fileInputRef}
                accept=".json"
                onChange={handleFileSelect}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 px-5 py-2.5 bg-slate-800 hover:bg-slate-900 text-white font-semibold rounded-xl text-sm shadow-sm transition"
              >
                <Upload className="w-4 h-4" />
                JSONファイルを選択して復元
              </button>
            </div>
          </div>

          <div className="pt-6 border-t border-rose-100 space-y-3">
            <h3 className="text-base font-bold text-rose-600 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              全データの初期化
            </h3>
            <p className="text-xs text-slate-500">
              ブラウザ内に保存されているすべての学習記録・予定・設定を消去し、初期状態にリセットします。実行前に現在のバックアップをダウンロードすることをお勧めします。
            </p>
            <div className="pt-1">
              <button
                onClick={() => {
                  if (confirm('【警告】すべてのデータが削除されます。直前のバックアップをダウンロードしましたか？本当に初期化しますか？')) {
                    resetAllData();
                    showToast('すべてのデータを初期化しました');
                  }
                }}
                className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold rounded-xl text-xs border border-rose-200 transition"
              >
                全データを初期化する
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
