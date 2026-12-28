import React, { useEffect, useState } from 'react';
import { Alert, Image, Linking, SafeAreaView, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { supabase as db, isSupabaseConfigured } from './supabase';

const TRADES = ['مباني', 'كهرباء', 'ميكانيكا وسباكة', 'سيارات', 'جوالات', 'كاميرات وشبكات'];
const right = { textAlign: 'right', writingDirection: 'rtl' };
const T = ({ children, big }) => <Text style={[right, { fontSize: big ? 24 : 16, fontWeight: big ? '800' : '400', marginVertical: 4, color: '#12303a' }]}>{children}</Text>;
const B = ({ t, on, alt }) => <TouchableOpacity onPress={on} style={{ backgroundColor: alt ? '#fff' : '#0b6673', borderColor: '#0b6673', borderWidth: 1, borderRadius: 10, padding: 12, marginVertical: 4 }}><Text style={{ textAlign: 'center', color: alt ? '#0b6673' : '#fff', fontWeight: '700' }}>{t}</Text></TouchableOpacity>;
const I = (p) => <TextInput placeholderTextColor="#789" {...p} style={[right, { backgroundColor: '#fff', color: '#12303a', borderRadius: 10, padding: 12, marginVertical: 4 }]} />;
const Card = ({ children }) => <View style={{ backgroundColor: '#fff', borderRadius: 12, padding: 12, marginVertical: 6 }}>{children}</View>;
const Pick = ({ items, value, on }) => <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6 }}>{items.map(([k, l]) => <B key={k} t={l} alt={value !== k} on={() => on(k)} />)}</View>;
const fail = (e) => e && Alert.alert('تنبيه', e.message);

function Auth() {
  const [f, set] = useState({ email: '', password: '', code: '' });
  const [reset, setReset] = useState(false);
  const v = (k) => ({ value: f[k], onChangeText: (x) => set({ ...f, [k]: x }), autoCapitalize: 'none' });
  const signUp = async (role) => {
    const { data, error } = await db.auth.signUp({ email: f.email.trim(), password: f.password, options: { data: { role } } });
    if (error) return fail(error);
    if (!data.session) Alert.alert('فعّل حسابك', 'افتح رابط التفعيل في بريدك ثم سجل الدخول');
  };
  const sendCode = async () => { const { error } = await db.auth.resetPasswordForEmail(f.email.trim()); if (error) return fail(error); setReset(true); };
  const change = async () => {
    const { error } = await db.auth.verifyOtp({ email: f.email.trim(), token: f.code, type: 'recovery' });
    if (error) return fail(error);
    fail((await db.auth.updateUser({ password: f.password })).error);
  };
  return <>
    <T big>التقاء الفنيين</T><T>{TRADES.join('، ')}</T>
    <I placeholder="البريد الإلكتروني" keyboardType="email-address" {...v('email')} />
    <I placeholder={reset ? 'كلمة المرور الجديدة' : 'كلمة المرور'} secureTextEntry {...v('password')} />
    {reset ? <><I placeholder="الرمز المرسل للبريد" {...v('code')} /><B t="تغيير كلمة المرور" on={change} /></> : <>
      <B t="دخول" on={async () => fail((await db.auth.signInWithPassword({ email: f.email.trim(), password: f.password })).error)} />
      <B t="تسجيل فني جديد" alt on={() => signUp('tech')} /><B t="تسجيل عميل جديد" alt on={() => signUp('user')} />
      <B t="نسيت كلمة المرور" alt on={sendCode} /></>}
  </>;
}

function Tech({ uid }) {
  const [me, setMe] = useState(undefined);
  const [f, set] = useState({ trade: TRADES[0] });
  const [plan, setPlan] = useState('month');
  const [orders, setOrders] = useState([]);
  const [renew, setRenew] = useState(false);
  const [sent, setSent] = useState(false);
  const load = async () => {
    const { data, error } = await db.from('technicians').select('*').eq('id', uid).maybeSingle();
    if (error) return fail(error);
    setMe(data);
    const o = await db.from('orders').select('*, contacts(*)').eq('tech_id', uid).order('created_at', { ascending: false });
    setOrders(o.data || []);
    const p = await db.from('payments').select('id').eq('tech_id', uid).eq('approved', false);
    setSent(!!p.data?.length);
  };
  useEffect(() => { load(); }, []);
  if (me === undefined) return <T>جار التحميل…</T>;
  const save = async () => {
    const { national_id, ...row } = f;
    if (['full_name', 'city', 'governorate', 'phone', 'skills'].some((k) => !row[k]?.trim()) || row.full_name.trim().split(/\s+/).length < 3 || !/^[12]\d{9}$/.test(national_id || ''))
      return Alert.alert('أكمل البيانات', 'الاسم ثلاثي، ورقم الهوية أو الإقامة 10 أرقام، وكل الحقول إجبارية عدا المحل');
    let r = await db.from('technicians').insert({ id: uid, ...row });
    if (r.error && r.error.code !== '23505') return fail(r.error);
    r = await db.from('tech_private').insert({ id: uid, national_id });
    if (r.error) return fail(r.error);
    load();
  };
  if (!me) return <>
    <T big>بياناتك</T>
    {[['full_name', 'الاسم الثلاثي حسب الهوية'], ['national_id', 'السجل المدني أو رقم الإقامة'], ['city', 'المدينة'], ['governorate', 'المحافظة'], ['phone', 'رقم الجوال'], ['skills', 'العمل الذي تجيده'], ['shop', 'موقع المحل (إن وجد)']].map(([k, l]) =>
      <I key={k} placeholder={l} value={f[k] || ''} onChangeText={(x) => set((s) => ({ ...s, [k]: x }))} />)}
    <Pick items={TRADES.map((x) => [x, x])} value={f.trade} on={(trade) => set({ ...f, trade })} />
    <B t="حفظ ومتابعة للدفع" on={save} />
  </>;
  const pay = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ quality: 0.6 });
    if (res.canceled) return;
    const path = `${uid}/${Date.now()}.jpg`;
    const body = await (await fetch(res.assets[0].uri)).arrayBuffer();
    let r = await db.storage.from('receipts').upload(path, body, { contentType: res.assets[0].mimeType || 'image/jpeg' });
    if (r.error) return fail(r.error);
    r = await db.from('payments').insert({ tech_id: uid, plan, receipt_path: path });
    if (r.error) return fail(r.error);
    setRenew(false); load();
  };
  const active = me.expires_at && new Date(me.expires_at) > new Date();
  if (!active || renew) return <>
    <T big>الاشتراك</T>
    {sent && <T>وصل إيصالك وهو بانتظار اعتماد الإدارة.</T>}
    <Pick items={[['month', 'شهر: 200'], ['year', 'سنة: 1000']]} value={plan} on={setPlan} />
    <T>حوّل إلى: (اسم البنك ورقم الآيبان)</T>
    <B t="إرفاق الإيصال وإرساله" on={pay} />
    {renew ? <B t="رجوع" alt on={() => setRenew(false)} /> : <B t="تحديث" alt on={load} />}
  </>;
  const upd = async (q) => { fail((await q).error); load(); };
  return <>
    <T big>{me.full_name}</T><T>{me.trade}، {me.city}</T><T>ينتهي الاشتراك: {new Date(me.expires_at).toLocaleDateString('en-GB')}</T>
    <B t={me.available ? 'متاح ✅' : 'غير متاح ⛔'} alt on={() => upd(db.from('technicians').update({ available: !me.available }).eq('id', uid))} />
    <B t="تجديد الاشتراك" alt on={() => setRenew(true)} /><B t="تحديث الطلبات" alt on={load} />
    {orders.map((o) => <Card key={o.id}><T>{o.status}: {o.reason}</T><T>{new Date(o.created_at).toLocaleString('en-GB')}</T>
      {o.status === 'جديد' && ['مقبول', 'محظور'].map((s) => <B key={s} t={s === 'مقبول' ? 'قبول' : 'حظر'} alt={s === 'محظور'} on={() => upd(db.from('orders').update({ status: s }).eq('id', o.id))} />)}
      {o.status === 'مقبول' && o.contacts && <><T>{o.contacts.name}: {o.contacts.phone}</T><T>{o.contacts.location}</T></>}
    </Card>)}
  </>;
}

function Customer({ uid }) {
  const [list, setList] = useState([]);
  const [orders, setOrders] = useState([]);
  const [trade, setTrade] = useState(TRADES[0]);
  const [to, setTo] = useState(null);
  const [f, set] = useState({ why: '', name: '', phone: '', loc: '' });
  const load = async () => {
    const t = await db.from('technicians').select('*').eq('trade', trade).eq('available', true).gt('expires_at', new Date().toISOString());
    fail(t.error); setList(t.data || []);
    const o = await db.from('orders').select('*').eq('customer_id', uid).order('created_at', { ascending: false });
    setOrders(o.data || []);
  };
  useEffect(() => { load(); }, [trade]);
  const send = async () => {
    if (Object.values(f).some((x) => !x.trim())) return Alert.alert('أكمل كل الحقول');
    const { error } = await db.rpc('create_order', { t: to.id, why: f.why, cname: f.name, cphone: f.phone, loc: f.loc });
    if (error) return fail(error);
    setTo(null); load();
  };
  if (to) return <>
    <T big>طلب إلى {to.full_name}</T>
    {[['name', 'اسمك'], ['phone', 'جوالك'], ['loc', 'الموقع أو رابط الخريطة'], ['why', 'سبب الطلب']].map(([k, l]) =>
      <I key={k} placeholder={l} value={f[k]} onChangeText={(x) => set((s) => ({ ...s, [k]: x }))} />)}
    <B t="إرسال" on={send} /><B t="رجوع" alt on={() => setTo(null)} />
  </>;
  return <>
    <T big>ابحث عن فني</T><Pick items={TRADES.map((x) => [x, x])} value={trade} on={setTrade} />
    {list.map((t) => <Card key={t.id}><T>{t.full_name}، {t.city}</T><T>{t.skills}</T>
      <B t={`اتصال ${t.phone}`} alt on={() => Linking.openURL(`tel:${t.phone}`)} /><B t="طلب الفني" on={() => setTo(t)} /></Card>)}
    <T big>طلباتي</T><B t="تحديث" alt on={load} />
    {orders.map((o) => <Card key={o.id}><T>{o.status}: {o.reason}</T>
      {o.status !== 'ملغي' && <B t="إلغاء الطلب" alt on={async () => { fail((await db.from('orders').update({ status: 'ملغي' }).eq('id', o.id)).error); load(); }} />}</Card>)}
  </>;
}

function Admin() {
  const [rows, setRows] = useState([]);
  const load = async () => { const r = await db.from('payments').select('*, technicians(full_name)').order('created_at'); fail(r.error); setRows(r.data || []); };
  useEffect(() => { load(); }, []);
  const income = rows.filter((p) => p.approved).reduce((s, p) => s + (p.plan === 'year' ? 1000 : 200), 0);
  const open = async (path) => { const { data, error } = await db.storage.from('receipts').createSignedUrl(path, 300); if (error) return fail(error); Linking.openURL(data.signedUrl); };
  return <>
    <T big>الإدارة</T><T>الدخل: {income} ريال</T><B t="تحديث" alt on={load} />
    {rows.filter((p) => !p.approved).map((p) => <Card key={p.id}><T>{p.technicians?.full_name}: {p.plan === 'year' ? 'سنوي' : 'شهري'}</T>
      <B t="عرض الإيصال" alt on={() => open(p.receipt_path)} />
      <B t="اعتماد" on={async () => { fail((await db.rpc('approve_payment', { pid: p.id })).error); load(); }} /></Card>)}
  </>;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    if (!db) return undefined;
    const { data } = db.auth.onAuthStateChange((_, s) => setUser(s?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => { setAdmin(false); if (db && user) db.rpc('is_admin').then((r) => setAdmin(!!r.data)); }, [user?.id]);
  if (!isSupabaseConfigured) {
    return <SafeAreaView style={{ flex: 1, backgroundColor: '#eef2f3' }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 60 }}>
        <T big>التقاء الفنيين</T>
        <Card>
          <T big>التطبيق يحتاج ربط قاعدة البيانات</T>
          <T>لم يتم ربط Supabase بعد، لذلك تسجيل الدخول والبيانات غير متاحة حاليًا.</T>
          <T>أضف رابط مشروع Supabase ومفتاح anon ثم أعد بناء التطبيق.</T>
        </Card>
      </ScrollView>
    </SafeAreaView>;
  }
  return <SafeAreaView style={{ flex: 1, backgroundColor: '#eef2f3' }}>
    <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 40 }} keyboardShouldPersistTaps="handled">
      {!user ? <Auth /> : <>
        {admin ? <Admin /> : user.user_metadata.role === 'tech' ? <Tech key={user.id} uid={user.id} /> : <Customer key={user.id} uid={user.id} />}
        <B t="تسجيل الخروج" alt on={() => db.auth.signOut()} /></>}
    </ScrollView>
  </SafeAreaView>;
}
