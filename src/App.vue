<template>
  <div class="flex flex-col h-full relative font-sans bg-brand-bg text-white overflow-hidden">
    
    <div v-if="updateState" role="status" aria-live="polite" class="fixed bottom-24 left-4 right-4 mx-auto max-w-md z-[10000] rounded-2xl bg-sky-950 border border-sky-400/50 px-4 py-3 text-sm text-white shadow-xl">
      <strong class="block">✨ มีเวอร์ชันใหม่</strong>
      <span class="block mt-1 text-sky-100">{{ updateState === 'updating' ? 'กำลังรีเฟรชเพื่ออัปเดตใน 3 วินาที…' : 'จะอัปเดตอัตโนมัติเมื่อคุณทำรายการเสร็จ' }}</span>
    </div>
    <!-- แจ้งเตือน Toast -->
    <Transition name="toast">
      <div v-if="toastMsg" class="fixed top-safe mt-5 left-1/2 -translate-x-1/2 px-5 py-2 rounded-full font-semibold shadow-xl z-[9999] whitespace-nowrap flex items-center gap-2"
           :class="isError ? 'bg-red-500 text-white' : 'bg-green-500 text-white'">
        {{ toastMsg }}
      </div>
    </Transition>

    <!-- 🎉 ฉลองเฉพาะจังหวะปิดยอดจริง ๆ: จ่ายบิลครบ / เพื่อนคืนครบ -->
    <Transition name="celebrate">
      <div v-if="celebration" class="celebrate pointer-events-none fixed inset-0 z-[9998] flex flex-col items-center justify-center gap-4" role="status">
        <div class="celebrate-mark">
          <i v-for="n in 10" :key="n" :style="{ '--a': n * 36 + 'deg' }" :class="n % 2 ? 'bg-brand-yellow' : 'bg-green-400'"></i>
          <svg viewBox="0 0 24 24" class="w-12 h-12 fill-none stroke-slate-900 stroke-[3]"><path class="check-draw" pathLength="1" d="M5 13l4.5 4.5L19 7.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </div>
        <p class="text-lg font-bold text-white text-center px-8">{{ celebration }}</p>
      </div>
    </Transition>

    <header class="account-header">
      <div class="min-w-0"><p class="text-xs text-slate-400">บันทึกเงินของคุณ</p><p class="text-lg font-bold tracking-tight">Moneybase</p></div>
      <div v-if="lineDisplayName && !isAdminMode" :title="lineDisplayName" class="account-badge"><span aria-hidden="true">👤</span><span class="truncate">{{ lineDisplayName }}</span></div>
      <button v-else @click="isAdminMode ? signOutAdmin() : openAdminMode()" class="account-badge"><span aria-hidden="true">🔐</span><span>{{ isAdminMode ? 'แอดมิน' : 'เข้าสู่ระบบ' }}</span></button>
    </header>

    <!-- 🌟 ส่วนเนื้อหาหลัก 🌟 -->
    <main ref="appScroll" class="app-scroll flex-1 min-h-0 overflow-y-auto scroll-smooth" @touchstart.passive="onPullStart" @touchmove.passive="onPullMove" @touchend="onPullEnd" @touchcancel="onPullCancel">
      <div v-if="currentTab === 'home' && (pullDistance > 0 || pullRefreshing)" class="pointer-events-none sticky top-0 z-30 h-0 flex justify-center" role="status" aria-live="polite">
        <div class="mt-2 rounded-full border border-sky-400/30 bg-slate-900/95 px-4 py-2 text-xs font-semibold text-sky-100 shadow-lg" :style="{ transform: `translateY(${Math.max(0, pullDistance - 48)}px)` }">
          <span class="inline-block mr-1" :class="{ 'animate-spin': pullRefreshing }">↻</span>
          {{ pullRefreshing ? 'กำลังรีเฟรช…' : pullDistance >= 64 ? 'ปล่อยเพื่อรีเฟรช' : 'ดึงลงเพื่อรีเฟรช' }}
        </div>
      </div>
      <div v-show="currentTab === 'home'" class="px-4 pt-4 pull-body" :style="pullStyle">
        <!-- ปัดซ้าย/ขวาที่การ์ดเพื่อเปลี่ยนเดือน -->
        <section ref="balanceCard" class="balance-card spring-back mb-5" :style="monthSwipe.style.value" v-on="monthSwipe.handlers">
          <div class="flex items-center justify-between gap-3 mb-5">
            <div class="flex items-center gap-2 text-sm font-semibold"><button @click="changeMonth(-1)" aria-label="เดือนก่อนหน้า" class="month-arrow">‹</button><span :key="monthDisplay" class="month-label" :style="{ '--from': monthDirection * 14 + 'px' }">{{ monthDisplay }}</span><button @click="changeMonth(1)" aria-label="เดือนถัดไป" class="month-arrow">›</button></div>
            <button @click="isSummaryOpen = true" class="rounded-full bg-slate-900 text-white px-4 py-2 text-xs font-semibold">ดูสรุป ↗</button>
          </div>
          <p class="text-sm text-slate-700">ยอดเงินคงเหลือรวม</p>
          <div v-if="showSkeleton && !shownMonth" class="skeleton skeleton-on-yellow h-10 w-3/5 mt-1" aria-hidden="true"></div>
          <p v-else class="balance-amount relative mt-1"><RollingNumber appear :text="summaryMoney(totalBalance)" /> <span class="text-lg font-medium">฿</span>
            <Transition name="delta"><span v-if="balanceDelta" :key="balanceDelta.id" class="balance-delta" :class="balanceDelta.amount > 0 ? 'bg-emerald-800' : 'bg-red-700'">{{ balanceDelta.amount > 0 ? '▲ +' : '▼ -' }}{{ summaryMoney(Math.abs(balanceDelta.amount)) }}</span></Transition>
          </p>
          <div class="grid grid-cols-2 gap-4 mt-5 pt-4 border-t border-slate-900/15 transition-opacity duration-200" :class="{ 'opacity-40': showSkeleton }">
            <div><p class="text-xs text-slate-700">รายรับเดือนนี้</p><p class="text-lg font-bold mt-1 text-emerald-900 break-words"><RollingNumber :text="summaryMoney(totalIncome)" /> ฿</p></div>
            <div><p class="text-xs text-slate-700">รายจ่ายเดือนนี้</p><p class="text-lg font-bold mt-1 text-red-700 break-words"><RollingNumber :text="summaryMoney(totalExpense)" /> ฿</p></div>
          </div>
        </section>
        <FinanceTools v-if="lineDisplayName || isAdminMode" ref="financeTools" :key="userId" :user-id="userId" :month="financeMonth" :api-base="API_BASE_URL" :auth-headers="financeHeaders" :revision="financeRevision" @changed="fetchMonthData" @busy="financeBusy = $event" @go-bills="currentTab = 'bills'" />
      </div>
      
      <Transition name="fade" mode="out-in">
        
        <!-- 🏠 แท็บหน้าแรก -->
        <section v-if="currentTab === 'home'" key="home" class="p-4 pull-body" :style="pullStyle">
          <h2 class="text-sm font-semibold text-slate-300 mb-3">รายการประจำเดือน</h2>

          <div v-if="showSkeleton" role="status">
            <p class="text-xs text-slate-400 mb-3">{{ loadingSlow ? 'เซิร์ฟเวอร์ตอบช้ากว่าปกติ รออีกสักครู่นะครับ…' : `กำลังดึงรายการและรวมยอดของ ${monthDisplay}…` }}</p>
            <div v-for="day in 2" :key="day" class="mb-4" aria-hidden="true">
              <div class="skeleton h-5 w-14 mb-2 ml-1"></div>
              <div class="bg-brand-card p-4 rounded-2xl border border-slate-700/40">
                <div v-for="row in 3" :key="row" class="flex items-center justify-between gap-6 py-3">
                  <div class="flex-1"><div class="skeleton h-4" :style="{ width: 45 + row * 12 + '%' }"></div><div class="skeleton h-3 w-1/4 mt-2"></div></div>
                  <div class="skeleton h-4 w-20"></div>
                </div>
              </div>
            </div>
          </div>

          <div v-else-if="loadFailed" class="flex flex-col items-center justify-center py-16 text-slate-300 gap-4">
            <span>โหลดรายการของ {{ monthDisplay }} ไม่สำเร็จ</span>
            <button type="button" @click="fetchMonthData()" class="press min-h-[44px] rounded-xl bg-slate-700 px-6 font-bold text-white">ลองใหม่</button>
          </div>

          <div v-else-if="groupedRecords.length === 0" class="flex flex-col items-center justify-center py-16 text-slate-400 gap-2">
            <span class="text-4xl">🍃</span>
            <span>ยังไม่มีรายการในเดือนนี้</span>
          </div>
          
          <template v-else>
          <div v-for="(group, index) in groupedRecords" :key="group.date" class="transaction-day stagger mt-4" :style="{ '--i': Math.min(index, 8) }">
            <div class="day-heading">
              <div class="text-[10px] uppercase tracking-wider font-bold opacity-80">วันที่</div>
              <div class="text-2xl font-black">{{ group.day }}</div>
            </div>
            <div class="min-w-0 bg-brand-card p-4 rounded-2xl border border-slate-700/40">
              <div class="flex justify-end gap-3 border-b border-slate-700/50 pb-2 mb-3 text-xs font-semibold tracking-wide">
                <span v-if="group.expense > 0" class="text-red-400 bg-red-400/10 px-2 py-0.5 rounded">↓ {{ group.expense.toLocaleString('th-TH') }}</span>
                <span v-if="group.income > 0" class="text-green-400 bg-green-400/10 px-2 py-0.5 rounded">↑ {{ group.income.toLocaleString('th-TH') }}</span>
              </div>
              
              <TransitionGroup name="row">
              <div v-for="item in group.items" :key="item.id" class="transaction-row" :class="{ 'row-fresh': freshIds.has(String(item.id)) }">
                <div>
                  <p class="text-white font-medium text-sm break-words">
                    <span v-if="item.type === 'ย้ายเงิน'">🔄 ย้ายเงิน</span>
                    <span v-else-if="item.type === 'ให้ยืมเงิน'">📤 ให้ยืม: {{ item.category }}</span>
                    <span v-else-if="item.type === 'ได้คืนจากลูกหนี้'">📥 ได้คืนจาก: {{ item.category }}</span>
                    <span v-else-if="item.type === WRITE_OFF">✂️ ตัดหนี้: {{ item.category }}</span>
                    <span v-else>{{ item.category }}</span>
                    <span class="text-[10px] text-slate-400 ml-2 font-normal bg-slate-800 px-1.5 py-0.5 rounded" v-if="item.time && item.time !== '-'">{{ item.time.substring(0,5) }} น.</span>
                    <span v-if="freshIds.has(String(item.id))" class="text-[10px] ml-2 font-bold bg-brand-yellow text-slate-900 px-1.5 py-0.5 rounded">ใหม่</span>
                  </p>
                  <p class="text-slate-400 text-xs mt-1 break-words">
                    <template v-if="item.type === 'ย้ายเงิน'">{{ item.account }} ➡️ {{ item.category }}</template>
                    <template v-else>{{ item.account }}</template>
                    <span v-if="item.note && item.note !== '-'" class="italic text-slate-300"> ({{ item.note }})</span>
                  </p>
                  <button v-if="receiptIds.has(String(item.id))" @click="openReceipt(item)" class="mt-2 text-xs font-bold text-sky-300 underline">📎 ดูรูปหลักฐาน</button>
                </div>
                <div class="transaction-actions">
                  <span class="font-bold text-sm tracking-wide" :class="isExpense(item.type) ? 'text-red-400' : (isIncome(item.type) ? 'text-green-400' : 'text-yellow-400')">
                    {{ isExpense(item.type) ? '-' : (isIncome(item.type) ? '+' : '') }}{{ summaryMoney(item.amount) }}
                  </span>
                  <button @click="financeTools?.view(item)" aria-label="ดูรายละเอียดรายการ" class="row-action text-sky-300">▤</button>
                  <button @click="deleteRecord(item)" aria-label="ลบรายการ" class="row-action text-slate-400 hover:text-red-400">×</button>
                </div>
              </div>
              </TransitionGroup>
            </div>
          </div>
          </template>
        </section>

        <!-- 📅 แท็บปฏิทินออมเงิน -->
        <section v-else-if="currentTab === 'calendar'" key="calendar" class="p-4">
          <div class="text-center font-bold text-lg text-slate-800 bg-brand-yellow rounded-t-2xl py-3 -mt-4 -mx-4 mb-4 shadow-md">
            📅 ปฏิทินออมเงิน
          </div>
          
          <div class="bg-brand-card border border-blue-500/50 border-dashed rounded-xl p-4 mb-5 shadow-sm">
            <div class="text-sm font-semibold mb-2 text-blue-400">🔮 โหมดจำลองรายรับล่วงหน้า</div>
            <div class="flex gap-2">
              <NumberField v-model="simulatedIncomeInput" number label="จำลองรายรับ (บาท)" placeholder="จำลองรายรับ..." class="min-w-0 flex-1 p-2 rounded-lg bg-slate-800/50 focus:bg-slate-800 text-white outline-none transition-colors border border-transparent focus:border-blue-500/50" />
              <button @click="applySimulation" class="bg-blue-600 text-white px-4 rounded-lg font-bold active:scale-90 transition-transform">จำลอง</button>
              <button v-if="simulatedIncome > 0" @click="clearSimulation" class="bg-red-500 text-white px-4 rounded-lg font-bold active:scale-90 transition-transform">ล้าง</button>
            </div>
            <div v-if="simulatedIncome > 0" class="text-[11px] text-yellow-400 mt-2">* หักลบเงินจำลอง {{ simulatedIncome.toLocaleString('th-TH') }} ฿ แล้ว</div>
          </div>

          <div class="bg-gradient-to-br from-sky-600 to-blue-700 rounded-2xl p-5 shadow-lg mb-5 text-white">
            <div class="text-sm font-semibold mb-1 text-sky-100 opacity-90">🎯 สถานะเป้าหมายปัจจุบัน</div>
            <div class="flex justify-between items-end mb-4">
              <div>
                <div class="text-xs text-sky-200">ยอดเงินที่ยังขาด{{ simulatedIncome > 0 ? ' (หลังจำลอง)' : '' }}</div>
                <div class="text-3xl font-black tracking-tight"><RollingNumber appear :text="calData.displayGap > 0 ? calData.displayGap.toLocaleString('th-TH', {minimumFractionDigits: 2}) : '0'" /> ฿</div>
              </div>
              <div class="text-right">
                <div class="text-xs text-sky-200">ต้องเก็บ{{ 'พรุ่งนี้' }}</div>
                <div class="text-lg font-bold text-yellow-300">{{ calData.displayGap > 0 ? calData.nextTargetTommorow.toLocaleString('th-TH', {minimumFractionDigits: 2}) : '0' }} ฿/วัน</div>
              </div>
            </div>
          </div>

          <!-- ตารางปฏิทิน (Grid) -->
          <div class="bg-brand-card p-4 rounded-2xl shadow-lg border border-slate-700/50 mb-5">
            <div class="flex justify-between items-center mb-3">
              <h3 class="text-sm font-bold text-slate-300">{{ monthDisplay }}</h3>
              <div class="text-[10px] text-slate-500 flex gap-2">
                <span class="flex items-center gap-1"><div class="w-2 h-2 rounded-full bg-green-500"></div> ทะลุเป้า</span>
                <span class="flex items-center gap-1"><div class="w-2 h-2 rounded-full bg-red-500"></div> พลาดเป้า</span>
              </div>
            </div>
            
            <div class="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400 mb-2">
              <div class="text-red-400">อา</div><div>จ</div><div>อ</div><div>พ</div><div>พฤ</div><div>ศ</div><div class="text-blue-400">ส</div>
            </div>
            
            <div class="grid grid-cols-7 gap-1.5">
              <div v-for="(day, index) in calendarGrid" :key="index"
                   @click="openDayInfo(day)"
                   class="aspect-square flex flex-col items-center justify-center rounded-xl relative cursor-pointer transition-all duration-200 select-none"
                   :class="[
                     day.empty ? 'invisible' : 'bg-slate-800/40 hover:bg-slate-700 active:scale-90',
                     day.isToday ? 'border-2 border-brand-yellow text-brand-yellow font-black shadow-[0_0_10px_rgba(252,211,77,0.3)]' : 'text-slate-300 font-medium',
                     selectedDayInfo?.day === day.day ? 'ring-2 ring-blue-500 bg-blue-900/50' : ''
                   ]">
                <span v-if="!day.empty">{{ day.day }}</span>
                <!-- จุดสีบอกสถานะ -->
                <div v-if="!day.empty && day.data" class="absolute bottom-1 w-1.5 h-1.5 rounded-full"
                     :class="day.data.diff >= 0 || (day.data.target===0 && day.data.actual===0) ? 'bg-green-500' : 'bg-red-500'">
                </div>
              </div>
            </div>
          </div>

          <!-- รายละเอียดของวันที่เลือก -->
          <Transition name="fade" mode="out-in">
            <div v-if="selectedDayInfo && !selectedDayInfo.empty" :key="selectedDayInfo.day" class="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl p-5 shadow-lg border-2 transition-all duration-300 relative overflow-hidden"
                 :class="selectedDayInfo.data ? (selectedDayInfo.data.diff >= 0 || (selectedDayInfo.data.target===0 && selectedDayInfo.data.actual===0) ? 'border-green-500/50' : 'border-red-500/50') : 'border-slate-700/50'">
              
              <div class="flex justify-between items-center border-b border-slate-700/50 pb-3 mb-4">
                <div class="font-bold text-lg flex items-center gap-2" :class="selectedDayInfo.isToday ? 'text-yellow-400' : 'text-white'">
                  {{ selectedDayInfo.isToday ? '📌 วันนี้' : `📅 วันที่ ${selectedDayInfo.day} ${monthDisplay.split(' ')[0]}` }}
                </div>
                <div v-if="selectedDayInfo.data" class="text-xs font-bold text-slate-300 bg-slate-800/80 px-3 py-1.5 rounded-full border border-slate-700">
                  เป้าหมาย: {{ selectedDayInfo.data.target.toLocaleString('th-TH', {minimumFractionDigits: 2}) }} ฿
                </div>
              </div>

              <div v-if="selectedDayInfo.data">
                <div class="flex justify-between items-center mb-2">
                  <div class="text-sm text-slate-400">เก็บได้จริง:</div>
                  <div class="text-2xl font-black" :class="selectedDayInfo.data.actual >= 0 ? 'text-green-400' : 'text-red-400'">
                    {{ selectedDayInfo.data.actual > 0 ? '+' : '' }}{{ selectedDayInfo.data.actual.toLocaleString('th-TH') }} ฿
                  </div>
                </div>
                
                <div class="flex justify-between items-center bg-slate-800/50 p-3 rounded-xl mt-4 border border-slate-700/30">
                  <div class="text-xs font-bold" :class="selectedDayInfo.data.diff >= 0 ? 'text-green-500' : 'text-red-500'" v-if="!(selectedDayInfo.data.target===0 && selectedDayInfo.data.actual===0)">
                    {{ selectedDayInfo.data.diff >= 0 ? '🎉 ทะลุเป้า' : '📉 พลาดเป้า' }} ({{ selectedDayInfo.data.diff >= 0 ? '+' : '-' }}{{ Math.abs(selectedDayInfo.data.diff).toLocaleString('th-TH', {minimumFractionDigits: 2}) }})
                  </div>
                  <div class="text-slate-500 text-xs font-bold" v-else>✅ ตามเป้าหมาย</div>
                  
                  <div v-if="selectedDayInfo.data.isPast && calData.currentGapReal > 0" class="text-[10px] text-slate-400 font-medium">เป้าถัดไป {{ selectedDayInfo.data.nextTarget.toLocaleString('th-TH', {maximumFractionDigits: 0}) }} ฿</div>
                  <div v-if="selectedDayInfo.isToday && calData.isCurrentMonth && calData.displayGap > 0" class="text-[10px] text-yellow-400 font-bold bg-yellow-400/10 px-2 py-1 rounded">เป้าพรุ่งนี้ {{ selectedDayInfo.data.nextTarget.toLocaleString('th-TH', {maximumFractionDigits: 0}) }} ฿</div>
                </div>
              </div>
              <div v-else class="flex flex-col items-center justify-center py-6 text-slate-500 gap-2">
                <span class="text-3xl">⏳</span>
                <span class="text-sm font-medium">รอการบันทึกผล (ยังไม่ถึงกำหนด)</span>
              </div>
            </div>
          </Transition>
        </section>

        <!-- 🤝 แท็บคนยืมเงิน -->
        <section v-else-if="currentTab === 'debtors'" key="debtors" class="p-4">
          <div class="text-center font-bold text-lg text-slate-800 bg-brand-yellow rounded-t-2xl py-3 -mt-4 -mx-4 mb-4 shadow-md">
            🤝 คนยืมเงิน (ลูกหนี้)
          </div>
          <div class="bg-gradient-to-br from-violet-500 to-indigo-600 rounded-2xl p-6 shadow-lg mb-5 text-white text-center">
            <div class="text-sm font-medium mb-1 opacity-90">ยอดเงินที่ยังค้างรวม</div>
            <div class="text-4xl font-black tracking-tight"><RollingNumber appear :text="totalDebtors.toLocaleString('th-TH')" /> ฿</div>
          </div>

          <button @click="openForm('debtor')" class="w-full bg-gradient-to-r from-violet-600 to-indigo-600 text-white py-4 rounded-2xl font-bold text-lg mb-6 press shadow-[0_4px_20px_rgba(124,58,237,0.4)] flex justify-center items-center gap-2 hover:brightness-110">
            <svg class="w-6 h-6 fill-white" viewBox="0 0 24 24"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
            จดให้ยืม / ได้คืน
          </button>
          
          <div class="mb-5 rounded-2xl bg-brand-card p-4 border border-slate-700/50">
            <div class="text-white font-bold mb-3">👥 รายชื่อคนยืมในบัญชี</div>
            <form @submit.prevent="addDebtorPerson" class="flex gap-2">
              <input v-model.trim="newDebtorPerson" maxlength="120" placeholder="ชื่อคนยืมใหม่" class="min-w-0 flex-1 rounded-xl bg-brand-bg px-3 py-2 text-white outline-none border border-slate-700">
              <button type="submit" :disabled="savingDebtorPerson" class="rounded-xl bg-violet-600 px-4 py-2 text-white font-bold disabled:opacity-50">เพิ่ม</button>
            </form>
            <div v-if="visibleDebtorPeople.length" class="mt-2 text-[11px] text-slate-400">แตะชื่อเพื่อดูรายการ แก้ชื่อ หรือซ่อนชื่อ</div>
            <div v-if="visibleDebtorPeople.length" class="mt-2 flex flex-wrap gap-2">
              <button v-for="name in visibleDebtorPeople" :key="name" type="button" @click="openDebtorDetail(name)" :aria-label="`ดูหรือแก้ไข ${name}`" class="min-h-[36px] rounded-full bg-violet-500/15 px-3 py-1 text-sm text-violet-200 active:scale-95">{{ name }}</button>
            </div>
          </div>

          <div v-if="visibleDebtorsList.length === 0" class="text-center text-slate-400 py-12 flex flex-col items-center gap-2">
            <span class="text-4xl">😇</span>
            <span>ไม่มีใครยืมเงินคุณเลย ยอดเยี่ยม!</span>
          </div>
          <button v-else v-for="(d, index) in visibleDebtorsList" :key="d.name" type="button" :style="{ '--i': Math.min(index, 8) }" @click="openDebtorDetail(d.name)" :aria-label="`ดูรายการของ ${d.name}`" class="stagger block w-full text-left bg-brand-card rounded-2xl p-4 mb-3 border-l-4 border-violet-500 shadow-sm hover:translate-x-1 active:scale-[0.98] transition-transform">
            <div class="flex items-center gap-4">
              <div class="bg-violet-500/20 text-violet-400 p-2.5 rounded-xl text-xl">👤</div>
              <div class="min-w-0 flex-1">
                <div class="font-bold text-base text-white truncate">{{ d.name }}</div>
                <div class="text-xs text-slate-400 mt-0.5">สถานะการคืนเงิน</div>
              </div>
              <span class="text-xs font-bold text-violet-300 shrink-0">ดูรายการ ›</span>
            </div>

            <div class="grid grid-cols-2 gap-2 mt-3">
              <div class="bg-green-500/10 border border-green-500/20 rounded-xl px-3 py-2">
                <div class="text-[10px] text-green-400 font-bold">💰 คืนแล้ว</div>
                <div class="text-sm text-green-300 font-black mt-0.5">
                  {{ d.repaid.toLocaleString('th-TH') }} ฿
                </div>
              </div>
              <div class="bg-yellow-500/10 border border-yellow-500/20 rounded-xl px-3 py-2">
                <div class="text-[10px] text-yellow-400 font-bold">⏳ เหลือ</div>
                <div class="text-sm font-black mt-0.5" :class="d.amount > 0 ? 'text-yellow-300' : 'text-green-300'">
                  {{ d.amount.toLocaleString('th-TH') }} ฿
                </div>
              </div>
            </div>

            <div v-if="d.amount <= 0" class="mt-2 text-center text-[11px] font-bold text-green-400 bg-green-500/10 rounded-lg py-1.5">
              ✅ คืนเงินครบแล้ว
            </div>
          </button>

          <div v-if="hiddenDebtors.length" class="mt-2 rounded-2xl border border-slate-700/50 p-4">
            <button type="button" @click="showHiddenDebtors = !showHiddenDebtors" :aria-expanded="showHiddenDebtors" class="w-full min-h-[40px] flex items-center justify-between text-sm font-bold text-slate-300">
              <span>🙈 ชื่อที่ซ่อนไว้ ({{ hiddenDebtors.length }})</span><span>{{ showHiddenDebtors ? '▲' : '▼' }}</span>
            </button>
            <div v-if="showHiddenDebtors" class="mt-2">
              <div class="text-[11px] text-slate-400 mb-2">แตะชื่อเพื่อดูรายการ หรือเลิกซ่อน</div>
              <div class="flex flex-wrap gap-2">
                <button v-for="name in hiddenDebtors" :key="name" type="button" @click="openDebtorDetail(name)" class="min-h-[36px] rounded-full bg-slate-700/40 px-3 py-1 text-sm text-slate-300 active:scale-95">{{ name }}</button>
              </div>
            </div>
          </div>
        </section>

        <!-- 📋 แท็บบิลรายเดือน -->
        <section v-else-if="currentTab === 'bills'" key="bills" class="p-4">
          <div class="text-center font-bold text-lg text-slate-800 bg-brand-yellow rounded-t-2xl py-3 -mt-4 -mx-4 mb-4 shadow-md">
            📋 บิลรายเดือน
          </div>
          <div class="bg-gradient-to-br from-amber-500 to-orange-600 rounded-2xl p-6 shadow-lg mb-4 text-white text-center">
            <div class="text-sm font-medium mb-1 opacity-90">ยอดบิลชำระแล้วเดือนนี้</div>
            <div class="text-4xl font-black tracking-tight"><RollingNumber appear :text="billsData.totalPaid.toLocaleString('th-TH')" /> ฿</div>
          </div>

          <button @click="openForm('bill')" class="w-full bg-gradient-to-r from-orange-500 to-amber-500 text-white py-4 rounded-2xl font-bold text-lg mb-6 press shadow-[0_4px_20px_rgba(245,158,11,0.4)] flex justify-center items-center gap-2 hover:brightness-110">
            <svg class="w-6 h-6 fill-white" viewBox="0 0 24 24"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
            จดบิลเพิ่ม
          </button>

          <div v-if="billsData.totalUnpaid > 0">
            <div v-if="billsData.remainingToSave <= 0" class="bg-green-500/10 border border-green-500/30 rounded-xl p-3 mb-5 backdrop-blur-sm">
              <div class="text-xs text-green-400 mb-1 font-bold">🎯 เป้าหมายเตรียมเงินจ่ายบิล</div>
              <div class="text-sm font-medium text-green-300">🎉 ตอนนี้ยอดเงินคงเหลือพอจ่ายบิลทั้งหมดแล้วครับ!</div>
            </div>
            <div v-else class="bg-red-500/10 border border-red-500/30 rounded-xl p-3 mb-5 backdrop-blur-sm">
              <div class="text-xs text-red-400 mb-1 font-bold">🎯 ขาดเงินอีก {{ billsData.remainingToSave.toLocaleString('th-TH') }} ฿ จึงจะพอจ่ายทุกบิล</div>
              <div class="text-sm font-medium text-red-300">{{ billsData.plan.days > 1 ? 'ต้องเก็บเงินเพิ่มวันละ' : 'ต้องหาเงินเพิ่มวันนี้' }}: <span class="font-bold text-white bg-red-500/20 px-1.5 py-0.5 rounded">{{ summaryMoney(billsData.plan.perDay) }} ฿</span></div>
              <div v-if="billsData.plan.days > 1" class="text-xs text-red-200 mt-1">ถึง {{ formatIsoDate(billsData.plan.until) }} ({{ billsData.plan.days }} วัน นับวันนี้) รวม {{ billsData.plan.need.toLocaleString('th-TH') }} ฿ ให้ทันบิลที่ต้องจ่ายภายในวันนั้น</div>
              <div v-if="billsData.sharesPerDay > billsData.plan.perDay + 0.005" class="text-xs text-red-200 mt-1">ถ้าเก็บให้ทุกใบพร้อมกัน รวมวันละ {{ summaryMoney(billsData.sharesPerDay) }} ฿</div>
            </div>

            <h3 class="text-sm font-bold mb-3 text-red-400 flex items-center gap-2"><span class="w-2 h-2 bg-red-500 rounded-full animate-pulse"></span> ยอดค้างชำระ ({{ billsData.totalUnpaid.toLocaleString('th-TH') }} ฿)</h3>
            <div v-for="(b, index) in billsData.unpaid" :key="b.id" :style="{ '--i': Math.min(index, 8) }" class="stagger bg-brand-card rounded-xl p-3 mb-3 border-l-4 border-red-500 shadow-sm">
              <div class="flex justify-between items-center active:scale-[0.98] transition-transform">
              <div class="flex items-center gap-3 flex-1 cursor-pointer" @click="payUnpaidBill(b)">
                <div class="bg-red-500/20 text-red-400 p-2.5 rounded-xl text-lg">⏳</div>
                <div>
                  <div class="font-bold text-sm text-red-400">{{ b.category }} <span class="text-[10px] bg-slate-800 text-slate-300 px-1 rounded ml-1" v-if="b.time!=='-'">{{ b.time.substring(0,5) }}</span></div>
                  <div class="text-[11px] text-slate-400 mt-1">จดเมื่อ {{ b.date }} <span v-if="b.note!=='-'" class="text-yellow-400 font-medium">• {{ b.note }}</span> <span class="text-blue-400 ml-1">(คลิกเพื่อจ่าย 👆)</span></div>
                </div>
              </div>
              <div class="flex items-center gap-3">
                <div class="text-red-400 font-bold text-base">{{ b.amount.toLocaleString('th-TH') }} ฿</div>
                <button @click="deleteRecord(b)" class="text-slate-600 hover:text-red-500 p-1.5 bg-slate-800/50 hover:bg-red-500/10 rounded-lg active:scale-75 transition-all min-w-[44px] min-h-[44px]" aria-label="ลบบิล">🗑️</button>
              </div>
              </div>
              <div class="mt-2 rounded-lg bg-brand-bg px-3 py-2 text-xs text-slate-300">
                <template v-if="billsData.shares.get(b.id).short <= 0">✅ เงินที่มีพอจ่ายใบนี้แล้ว</template>
                <template v-else>
                  <div class="text-sm">{{ billsData.shares.get(b.id).days > 1 ? 'เก็บวันละ' : 'ต้องใช้วันนี้' }} <strong class="text-yellow-300">{{ summaryMoney(billsData.shares.get(b.id).perDay) }} ฿</strong></div>
                  <div class="mt-0.5 text-slate-400">ยังขาด {{ billsData.shares.get(b.id).short.toLocaleString('th-TH') }} ฿<template v-if="billsData.shares.get(b.id).days > 1"> · {{ billsData.shares.get(b.id).days }} วัน นับวันนี้</template><template v-if="!b.due_date"> · นับถึงสิ้นเดือน</template></div>
                </template>
              </div>
              <form v-if="dueEditId === b.id" @submit.prevent="saveDueDate(b)" class="mt-2 flex flex-wrap gap-2">
                <input v-model="dueDraft" type="date" :aria-label="`วันที่ต้องจ่าย ${b.category}`" class="[color-scheme:dark] min-w-0 flex-1 basis-full rounded-xl bg-brand-bg px-3 min-h-[44px] text-white text-base outline-none border border-slate-700">
                <button type="submit" :disabled="pendingWrites > 0 || (!dueDraft && !b.due_date)" class="flex-1 rounded-xl bg-sky-600 px-3 min-h-[44px] text-sm font-bold text-white disabled:opacity-40">{{ !dueDraft && b.due_date ? 'ลบวันที่' : 'บันทึก' }}</button>
                <button v-if="dueDraft" type="button" @click="dueDraft = ''" class="rounded-xl bg-slate-700 px-3 min-h-[44px] text-sm text-slate-200">ล้าง</button>
                <button type="button" @click="dueEditId = null" class="rounded-xl bg-slate-700 px-3 min-h-[44px] text-sm text-slate-200">ยกเลิก</button>
              </form>
              <button v-else type="button" @click="editDueDate(b)" class="mt-1 w-full min-h-[44px] text-left text-xs font-bold" :class="b.due_date ? 'text-slate-200' : 'text-sky-300'">
                <template v-if="b.due_date">📅 ต้องจ่าย {{ formatIsoDate(b.due_date) }} <span class="ml-1 rounded-md px-2 py-0.5" :class="dueLabel(b.due_date, currentDate).late ? 'bg-red-500/20 text-red-300' : 'bg-yellow-500/15 text-yellow-300'">{{ dueLabel(b.due_date, currentDate).text }}</span> <span class="ml-1 text-sky-300">แก้</span></template>
                <template v-else>📅 ตั้งวันที่ต้องจ่าย</template>
              </button>
            </div>
          </div>

          <h3 class="text-sm font-bold mb-3 mt-6 text-green-400 flex items-center gap-2"><span class="w-2 h-2 bg-green-500 rounded-full"></span> ชำระไปแล้ว</h3>
          <div v-if="billsData.paid.length === 0" class="text-center text-slate-500 py-6 text-sm">ยังไม่มีการจ่ายบิลในเดือนนี้</div>
          <div v-else v-for="b in billsData.paid" :key="b.id" class="bg-brand-card rounded-xl p-3 mb-2 flex justify-between items-center border-l-4 border-green-500 opacity-70 hover:opacity-100 transition-opacity" :class="{ 'row-fresh': freshIds.has(String(b.id)) }">
            <div class="flex items-center gap-3 flex-1">
              <div class="bg-green-500/20 text-green-400 p-2.5 rounded-xl text-lg">✅</div>
              <div>
                <div class="font-bold text-sm text-white">{{ b.category }} <span class="text-[10px] bg-slate-800 text-slate-400 px-1 rounded ml-1" v-if="b.time!=='-'">{{ b.time.substring(0,5) }}</span></div>
                <div class="text-[11px] text-slate-400 mt-1">{{ b.date }} • หักจาก {{ b.account }}</div>
              </div>
            </div>
            <div class="flex items-center gap-3">
              <div class="text-white font-bold">{{ b.amount.toLocaleString('th-TH') }} ฿</div>
              <button @click="deleteRecord(b)" class="text-slate-600 hover:text-red-500 p-1 bg-slate-800/50 rounded-lg active:scale-75 transition-all min-w-[44px] min-h-[44px]" aria-label="ลบบิล">🗑️</button>
            </div>
          </div>
        </section>
      </Transition>
    </main>

    <!-- 🌟 หน้าต่างสรุป (Modal) แบบ Slide-up -->
    <Transition name="summary" @enter="onSummaryEnter" @leave="onSummaryLeave">
      <div v-if="isSummaryOpen" class="fixed inset-0 bg-brand-bg z-50 flex flex-col">
        <div class="bg-brand-yellow p-4 pt-safe flex items-end justify-between shadow-md relative z-10">
          <button @click="isSummaryOpen = false" class="text-slate-800 font-bold px-2 py-1 active:scale-90 transition-transform flex items-center gap-1">
            <svg class="w-5 h-5 stroke-current" viewBox="0 0 24 24" fill="none" stroke-width="2"><polyline points="15 18 9 12 15 6"></polyline></svg> กลับ
          </button>
          <div class="font-bold text-lg text-slate-800">📊 สรุปการเงิน</div>
          <div class="w-16"></div>
        </div>
        <div class="overflow-y-auto flex-1 bg-brand-bg">
          <div class="max-w-6xl mx-auto p-4 sm:p-6 pb-24 space-y-6">
            <div class="flex items-center justify-between gap-3">
              <div><h2 class="text-xl font-bold">ภาพรวมการเงิน</h2><p class="text-sm text-slate-400 mt-1">{{ monthDisplay }}</p></div>
              <span class="text-xs text-slate-400">หน่วย: บาท</span>
            </div>

            <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
              <div data-shared-balance class="col-span-2 lg:col-span-1 relative z-10 bg-brand-yellow text-slate-900 rounded-2xl p-5">
                <p class="text-sm font-semibold">💰 เงินคงเหลือรวม</p>
                <p class="text-3xl sm:text-4xl font-extrabold tracking-tight mt-3 break-words">{{ summaryMoney(totalBalance) }} <span class="text-base">฿</span></p>
                <p class="text-xs mt-3 text-slate-700">ยอดสะสมทุกบัญชี</p>
              </div>
              <div class="bg-brand-card border border-slate-700/50 rounded-2xl p-4 sm:p-5">
                <p class="text-sm text-slate-300">💸 รายจ่ายเดือนนี้</p>
                <p class="text-xl sm:text-3xl font-bold text-red-400 mt-3 break-words">{{ summaryMoney(totalExpense) }} <span class="text-sm">฿</span></p>
                <p class="text-xs text-slate-400 mt-3">รวมบิลที่จ่ายแล้วและเงินให้ยืม</p>
              </div>
              <div class="bg-brand-card border border-slate-700/50 rounded-2xl p-4 sm:p-5">
                <p class="text-sm text-slate-300">📅 ใช้เฉลี่ยต่อวัน</p>
                <p class="text-xl sm:text-3xl font-bold text-sky-400 mt-3 break-words">{{ summaryMoney(avgDailyTotal) }} <span class="text-sm">฿</span></p>
                <p class="text-xs text-slate-400 mt-3">รายจ่ายเดือนนี้ ÷ {{ daysDivisor }} วัน</p>
              </div>
            </div>

            <section class="bg-brand-card border border-slate-700/50 rounded-2xl p-5">
              <h3 class="font-bold mb-4">รายรับและรายจ่าย</h3>
              <div class="grid sm:grid-cols-3 gap-5">
                <div><div class="flex justify-between gap-2 text-sm"><span class="text-slate-300">รับเข้า</span><strong class="text-green-400">{{ summaryMoney(totalIncome) }} ฿</strong></div><div class="h-2 bg-slate-800 rounded-full mt-3 overflow-hidden"><div class="h-full bg-green-400 rounded-full bar-grow" :style="{width: incWidth + '%'}"></div></div></div>
                <div><div class="flex justify-between gap-2 text-sm"><span class="text-slate-300">จ่ายออก</span><strong class="text-red-400">{{ summaryMoney(totalExpense) }} ฿</strong></div><div class="h-2 bg-slate-800 rounded-full mt-3 overflow-hidden"><div class="h-full bg-red-400 rounded-full bar-grow" :style="{width: expWidth + '%'}"></div></div></div>
                <div class="rounded-xl bg-slate-800/60 p-3 sm:-mt-2"><p class="text-xs text-slate-300">{{ totalIncome >= totalExpense ? 'รับมากกว่าจ่าย' : 'จ่ายมากกว่ารับ' }}</p><p class="text-xl font-bold mt-1" :class="totalIncome >= totalExpense ? 'text-green-400' : 'text-red-400'">{{ summaryMoney(Math.abs(totalIncome - totalExpense)) }} ฿</p></div>
              </div>
              <p class="text-xs text-slate-400 mt-4">เฉพาะรายจ่ายทั่วไป เฉลี่ย {{ summaryMoney(avgDailyGeneral) }} ฿/วัน · ไม่รวมบิลและเงินให้ยืม</p>
            </section>

            <div class="grid lg:grid-cols-2 gap-6 items-start">
              <section>
                <h3 class="font-bold mb-3">เงินอยู่ที่ไหน</h3>
                <div v-if="Object.keys(accountBalances).length" class="grid grid-cols-2 gap-3">
                  <div v-for="(bal, acc) in accountBalances" :key="acc" class="bg-brand-card border border-slate-700/50 rounded-2xl p-4 min-w-0">
                    <p class="text-sm text-slate-300 break-words">{{ summaryAccountIcon(acc) }} {{ acc }}</p>
                    <p class="text-xl font-bold mt-2 break-words" :class="bal < 0 ? 'text-red-400' : 'text-white'">{{ summaryMoney(bal) }} <span class="text-xs text-slate-400">฿</span></p>
                  </div>
                </div>
                <p v-else class="bg-brand-card rounded-2xl p-6 text-sm text-slate-400">ยังไม่มีรายการบัญชี</p>
              </section>

              <section class="bg-brand-card border border-slate-700/50 rounded-2xl p-5">
                <h3 class="font-bold">ใช้เงินไปกับอะไร</h3>
                <p class="text-xs text-slate-400 mt-1 mb-5">เรียงจากมากไปน้อย · สัดส่วนของรายจ่ายเดือนนี้</p>
                <p v-if="!sortedCategories.length" class="py-6 text-center text-sm text-slate-400">ยังไม่มีรายจ่ายในเดือนนี้</p>
                <div v-for="(cat, index) in (showAllSummaryCategories ? sortedCategories : sortedCategories.slice(0, 5))" :key="cat.name" class="mb-5 last:mb-0">
                  <div class="flex justify-between gap-3 text-sm items-start"><span class="min-w-0 break-words"><span class="text-slate-500 mr-2">{{ index + 1 }}</span>{{ cat.name }}</span><span class="font-semibold text-right shrink-0">{{ summaryMoney(cat.amount) }} ฿<span class="block text-xs font-normal text-slate-400 mt-1">{{ cat.percent }}%</span></span></div>
                  <div class="h-2 rounded-full bg-slate-800 mt-2 overflow-hidden"><div class="h-full rounded-full bar-grow" :class="index === 0 ? 'bg-brand-yellow' : 'bg-slate-500'" :style="{width: Math.min(100, Math.max(0, cat.percent)) + '%', '--i': Math.min(index, 8)}"></div></div>
                </div>
                <button v-if="sortedCategories.length > 5" @click="showAllSummaryCategories = !showAllSummaryCategories" class="w-full text-sm text-sky-400 py-2 mt-2 rounded-lg hover:bg-slate-800">{{ showAllSummaryCategories ? 'แสดง 5 อันดับแรก' : 'ดูทั้งหมด (' + sortedCategories.length + ' หมวด)' }}</button>
              </section>
            </div>
            <div v-if="sortedCategories.length" class="rounded-2xl border border-sky-500/20 bg-sky-500/10 p-4 text-sm text-slate-300 leading-relaxed">
              💡 ใช้จ่ายกับ <strong class="text-white">{{ sortedCategories[0].name }}</strong> มากที่สุด รวม <strong class="text-white">{{ summaryMoney(sortedCategories[0].amount) }} ฿</strong> คิดเป็น {{ sortedCategories[0].percent }}% ของรายจ่ายเดือนนี้
            </div>
            <section class="bg-brand-card border border-slate-700/50 rounded-2xl p-5">
              <h3 class="font-bold">🏷️ หมวดหมู่และบัญชีของฉัน</h3>
              <p class="text-xs text-slate-400 mt-1 mb-4">เพิ่มได้จากปุ่ม "➕ เพิ่ม..." ในหน้าจด · ลบออกแล้วรายการที่จดไว้ยังอยู่ครบ</p>
              <div v-for="k in customKinds" :key="k.kind" class="mb-3 last:mb-0">
                <div class="text-sm text-slate-300 mb-1.5">{{ k.title }}</div>
                <div v-if="customCategories[k.kind].length" class="flex flex-wrap gap-2">
                  <span v-for="c in customCategories[k.kind]" :key="c.id" class="rounded-full bg-sky-500/15 pl-3 pr-1 py-1 text-sm text-sky-200 flex items-center gap-1">
                    {{ c.name }}
                    <button type="button" @click="deleteCustomItem(c)" :disabled="pendingWrites > 0" class="w-7 h-7 rounded-full text-sky-300 hover:bg-red-500/30 hover:text-red-300 leading-none disabled:opacity-40" :aria-label="'ลบ ' + c.name">×</button>
                  </span>
                </div>
                <div v-else class="text-xs text-slate-500">ยังไม่มี</div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </Transition>

    <!-- 🌟 หน้าต่างจดบันทึก (Form Modal) แบบ Slide-up 🌟 -->
    <Transition name="reveal">
      <div v-if="isFormOpen" :style="{ '--ox': formOrigin.x + 'px', '--oy': formOrigin.y + 'px' }" class="form-screen fixed inset-0 bg-brand-bg z-50 flex flex-col">
        <div class="bg-brand-yellow pt-safe shadow-md relative z-10">
          <div class="px-4 py-3 flex justify-between items-center">
            <button @click="isFormOpen = false" class="text-slate-800 font-bold active:scale-90 transition-transform">✕ ยกเลิก</button>
            <div class="font-bold text-slate-800">{{ editingBillId ? 'ชำระบิล' : 'จดบันทึกใหม่' }}</div>
            <div class="w-16"></div>
          </div>
          <!-- แท็บชนิดของฟอร์ม -->
          <div v-if="!editingBillId" class="flex overflow-x-auto whitespace-nowrap hide-scrollbar px-2 pb-0">
            <button v-for="t in formTabs" :key="t.key" type="button" @click="formType = t.key" :aria-pressed="formType === t.key" :class="formType === t.key ? 'bg-brand-bg text-white' : 'text-slate-700 hover:text-slate-900'" class="min-h-[44px] px-3 py-3 rounded-t-2xl font-bold text-xs sm:text-sm transition-colors duration-200 flex-1 text-center">{{ t.label }}</button>
          </div>
        </div>

        <div class="p-5 flex-1 flex flex-col gap-4 overflow-y-auto bg-brand-bg">
          <div class="text-sky-400 font-medium text-sm text-center mb-2 bg-sky-500/10 py-1.5 rounded-full">{{ formDateDisplay }}</div>
          
          <div class="bg-brand-card p-6 rounded-3xl flex items-center gap-4 shadow-sm border border-slate-700/50 transition-colors focus-within:border-brand-yellow/50 focus-within:bg-slate-800/80">
            <div :key="formType" class="form-icon text-4xl font-bold" :class="formIconColor">{{ formIcon }}</div>
            <NumberField ref="amountField" v-model="formAmount" label="จำนวนเงิน (บาท)" placeholder="0" class="bg-transparent border-none outline-none text-white text-5xl w-full min-w-0 font-bold placeholder:text-slate-600 tracking-tight caret-yellow-400" />
            <div class="text-slate-500 text-3xl font-light">฿</div>
          </div>

          <template v-if="formType === 'transfer'">
            <ChipPicker v-model="formSourceAcc" :options="accountOptions" title="โอนจากบัญชี (ต้นทาง)" />
            <div class="text-center text-slate-500 font-bold text-xl my-[-5px]">↓</div>
            <ChipPicker v-model="formDestAcc" :options="accountOptions" :disabled="formSourceAcc ? [formSourceAcc] : []" title="ย้ายเข้าบัญชี (ปลายทาง)" />
            <label class="bg-brand-card p-4 rounded-2xl border border-slate-700/50 flex items-center gap-3">
              <span class="text-sm text-slate-300 shrink-0">ค่าธรรมเนียม</span>
              <NumberField v-model="formTransferFee" label="ค่าธรรมเนียม (บาท)" placeholder="0" class="bg-transparent text-white text-base w-full min-w-0 outline-none text-right" />
              <span class="text-slate-400">฿</span>
            </label>
            <div class="text-xs text-slate-400 px-1">หักค่าธรรมเนียมเพิ่มจากบัญชีต้นทาง</div>
          </template>
          
          <template v-else>
            <ChipPicker v-if="formType === 'debtor'" v-model="formDebtorAction" :options="debtorActionOptions" segmented tone="violet" aria-label="ประเภทรายการคนยืม" />
            <ChipPicker v-if="formType === 'bill'" v-model="formBillStatus" :options="billStatusOptions" segmented tone="yellow" aria-label="สถานะบิล" />
            <ChipPicker v-show="formType !== 'bill' || formBillStatus === 'จ่ายแล้ว'" v-model="formAccount" :options="accountOptions" title="บัญชีที่ใช้เงิน" />
            <template v-if="formType === 'debtor'">
              <ChipPicker v-if="formDebtorAction === 'repay'" v-model="formDebtorName" :options="repayPeopleOptions" title="คนที่คืนเงิน" tone="violet" empty="ไม่มีใครค้างเงินอยู่" />
              <ChipPicker v-else v-model="formDebtorName" :options="lendPeopleOptions" title="คนยืม" tone="violet" empty="ยังไม่มีชื่อคนยืม เพิ่มชื่อได้ที่หน้าคนยืม" />
            </template>
            <div v-if="formType === 'debtor' && formDebtorAction === 'repay' && formDebtorName" class="bg-brand-card p-4 rounded-2xl border border-slate-700/50">
              <div class="text-sm font-bold text-white">🧾 คืนเงินของรายการยืมไหน</div>
              <div class="text-[11px] text-slate-400 mb-2">เลือกได้หลายรายการ ยอดคืนจะหักรายการที่เก่าที่สุดก่อน</div>
              <div v-if="!debtorRecords" class="text-xs text-slate-400 py-2">กำลังโหลดรายการยืม...</div>
              <div v-else-if="repayLoans.length === 0" class="text-xs text-slate-400 py-2">ไม่มีรายการยืมที่ยังค้าง</div>
              <div v-else role="group" aria-label="รายการยืมที่คืน" class="flex flex-col gap-2 max-h-56 overflow-y-auto hide-scrollbar snap-y snap-proximity">
                <button v-for="loan in repayLoans" :key="loan.id" type="button" role="checkbox" :aria-checked="formRepaysIds.includes(String(loan.id))" @click="toggleRepayLoan(loan)"
                  class="snap-start shrink-0 flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left border transition-colors"
                  :class="formRepaysIds.includes(String(loan.id)) ? 'border-violet-400 bg-violet-500/15' : 'border-slate-700 bg-brand-bg'">
                  <span class="w-5 h-5 shrink-0 rounded-md border flex items-center justify-center text-xs font-black"
                    :class="formRepaysIds.includes(String(loan.id)) ? 'bg-violet-500 border-violet-400 text-white' : 'border-slate-500 text-transparent'">✓</span>
                  <div class="min-w-0 flex-1">
                    <div class="text-xs text-slate-200">🗓️ {{ formatThaiDate(loan.date) }}<span v-if="formatTime(loan.time)"> · {{ formatTime(loan.time) }}</span></div>
                    <div class="text-[11px] text-slate-400 truncate">ยืม {{ loan.amount.toLocaleString('th-TH') }} ฿<span v-if="loan.note && loan.note !== '-'"> · {{ loan.note }}</span></div>
                  </div>
                  <div class="text-right shrink-0">
                    <div class="text-sm font-black text-yellow-300">ค้าง {{ loan.remaining.toLocaleString('th-TH') }} ฿</div>
                    <div v-if="repayPartFor(loan)" class="text-[11px] font-bold text-green-400">หัก {{ repayPartFor(loan).toLocaleString('th-TH') }} ฿</div>
                  </div>
                </button>
              </div>
              <div v-if="selectedRepayLoans.length" class="mt-2 text-xs text-slate-300">
                เลือก {{ selectedRepayLoans.length }} รายการ · ค้างรวม {{ selectedRepayTotal.toLocaleString('th-TH') }} ฿
              </div>
            </div>
            <ChipPicker v-if="formType !== 'debtor'" v-model="formCategory" :options="categoryOptions" :title="formType === 'bill' ? 'บิล' : 'หมวดหมู่ / แท็ก'" />
          </template>
          
          <div v-if="formType === 'bill' && !editingBillId && formBillStatus === 'ยังไม่จ่าย'" class="bg-brand-card p-4 rounded-2xl border border-slate-700/50">
            <label for="bill-due-date" class="block text-sm text-slate-300 font-medium mb-2">📅 ต้องจ่ายวันที่ (ทางเลือก)</label>
            <div class="flex gap-2">
              <input id="bill-due-date" v-model="formDueDate" type="date" class="[color-scheme:dark] min-w-0 flex-1 rounded-xl bg-brand-bg px-3 min-h-[44px] text-white text-base outline-none border border-slate-700">
              <button v-if="formDueDate" type="button" @click="formDueDate = ''" class="rounded-xl bg-slate-700 px-3 text-sm text-slate-200">ล้าง</button>
            </div>
            <p class="mt-2 text-xs text-slate-400">ใช้คำนวณว่าต้องเก็บวันละเท่าไร ถ้าไม่ใส่จะนับถึงสิ้นเดือน</p>
          </div>

          <form v-if="newItem" @submit.prevent="saveNewItem" class="bg-brand-card p-3 rounded-2xl border border-sky-500/50 flex flex-col gap-2">
            <label for="new-custom-item" class="text-sm text-sky-300 font-medium">{{ newItemTitle }}</label>
            <div class="flex gap-2">
              <input id="new-custom-item" ref="newItemField" v-model.trim="newItemName" maxlength="60" :placeholder="newItem.kind === 'account' ? 'เช่น SCB, ออมสิน' : 'เช่น ค่าเลี้ยงแมว'" class="min-w-0 flex-1 rounded-xl bg-brand-bg px-3 py-2 text-white outline-none border border-slate-700 text-base">
              <button type="submit" :disabled="savingNewItem || !newItemName" class="rounded-xl bg-sky-600 px-4 py-2 text-white font-bold disabled:opacity-50">เพิ่ม</button>
              <button type="button" @click="newItem = null" class="rounded-xl bg-slate-700 px-3 py-2 text-slate-200">ยกเลิก</button>
            </div>
          </form>

          <div class="bg-brand-card p-4 rounded-2xl flex items-center gap-3 border border-slate-700/50 focus-within:border-slate-500 transition-colors">
            <input type="text" v-model="formNote" placeholder="📝 เพิ่มโน้ต (ทางเลือก)" class="bg-transparent w-full outline-none text-white font-medium text-base placeholder:text-slate-500">
          </div>

          <div v-if="formType === 'expense'" class="bg-brand-card p-4 rounded-2xl border border-slate-700/50">
            <label class="block text-sm text-slate-300 font-medium mb-2" for="expense-receipt">📎 รูปหลักฐาน (ทางเลือก)</label>
            <input id="expense-receipt" ref="receiptInput" type="file" accept="image/jpeg,image/png,image/webp" @change="onReceiptSelected" class="block w-full text-sm text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-sky-600 file:px-3 file:py-2 file:text-white">
            <div v-if="selectedReceipt" class="mt-2 flex items-center justify-between gap-2 text-xs text-slate-300">
              <span class="truncate">{{ selectedReceipt.name }}</span>
              <button type="button" @click="clearReceipt" class="text-red-300 font-bold">ลบรูป</button>
            </div>
            <p class="mt-2 text-xs text-slate-500">รองรับ JPG, PNG, WebP (รูปใหญ่จะถูกย่อให้อัตโนมัติ)</p>
          </div>

          <div class="save-dock">
            <button type="button" :disabled="pendingWrites > 0" @click="saveRecord" class="save-button press" :class="{ 'is-saving': saveState === 'saving', 'is-done': saveState === 'done' }" :aria-label="saveState === 'idle' ? undefined : saveStage">
              <span v-if="saveState === 'idle'">{{ editingBillId ? 'ยืนยันการชำระ' : 'บันทึกข้อมูล' }}</span>
              <span v-else-if="saveState === 'saving'" class="save-spinner" aria-hidden="true"></span>
              <svg v-else viewBox="0 0 24 24" aria-hidden="true" class="w-8 h-8 fill-none stroke-white stroke-[3]"><path class="check-draw" pathLength="1" d="M5 13l4.5 4.5L19 7.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
            <p v-if="saveState !== 'idle'" role="status" class="mt-2 text-center text-xs text-slate-300">{{ saveStage }}</p>
          </div>
        </div>
      </div>
    </Transition>

    <!-- 🌟 ปุ่มลอย (FAB) ซ่อนออโต้เมื่ออยู่หน้าคนยืมและบิล 🌟 -->
    <Transition name="fade">
      <div v-if="!isFormOpen && !isSummaryOpen && (currentTab === 'home' || currentTab === 'calendar')" class="entry-dock shrink-0 flex px-4 py-2 bg-brand-bg border-t border-slate-700/40">
        <button @click="openForm('expense')" class="press w-full min-h-[52px] bg-brand-blue text-white px-5 py-3 rounded-xl font-semibold flex justify-center items-center gap-2 hover:bg-blue-500">
          <svg class="w-5 h-5 stroke-white fill-none stroke-[2.5]" viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
          จดเพิ่ม
        </button>
      </div>
    </Transition>

    <!-- 🌟 Bottom Nav แบบ Smooth -->
    <Transition name="fade">
      <nav v-if="!isFormOpen && !isSummaryOpen" class="bottom-navigation bg-white text-slate-400 flex shrink-0 w-full">
        <div class="nav-indicator" :style="{ transform: `translateX(${tabIndex * 100}%)` }" aria-hidden="true"><i :key="currentTab"></i></div>
        <button v-for="t in navTabs" :key="t.key" type="button" @click="currentTab = t.key" :aria-current="currentTab === t.key ? 'page' : undefined" :class="{ 'text-brand-blue': currentTab === t.key }" class="nav-button">
          <span class="relative">
            <svg class="w-6 h-6 mb-1 stroke-current fill-none stroke-[2.5]" :class="{ 'nav-icon-on': currentTab === t.key }" viewBox="0 0 24 24" v-html="t.icon"></svg>
            <span v-if="t.key === 'bills' && billsData.unpaid.length" class="nav-badge">{{ billsData.unpaid.length }}<span class="sr-only"> บิลค้างชำระ</span></span>
          </span>
          <span class="text-[11px] font-bold">{{ t.label }}</span>
        </button>
      </nav>
    </Transition>
  </div>

  <!-- 🔐 Modal ใส่ PIN แอดมิน 4 ตัว -->
  <Transition name="pop" @enter="growFromTap">
  <div v-if="showPinModal" class="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
    <div role="dialog" aria-modal="true" aria-labelledby="admin-pin-title" class="bg-gray-900 border border-gray-800 w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl p-6 text-center shadow-2xl pop-panel">
      <div class="w-12 h-12 bg-yellow-500/10 text-yellow-400 rounded-full flex items-center justify-center mx-auto mb-3 text-xl font-bold">🔐</div>
      <h3 id="admin-pin-title" class="text-white text-lg font-bold mb-1">ใส่รหัสแอดมิน</h3>
      <p class="text-gray-400 text-sm mb-5">กดรหัส 4 ตัว ระบบจะตรวจให้ทันที</p>

      <div class="flex justify-center gap-4 mb-3" :class="{ 'pin-shake': pinShake }" role="status" :aria-label="`ใส่แล้ว ${enteredPin.length} จาก 4 ตัว`">
        <span v-for="i in 4" :key="i" class="w-4 h-4 rounded-full border-2 transition-colors"
          :class="pinError ? 'border-red-400 bg-red-400/30' : (i <= enteredPin.length ? 'border-yellow-400 bg-yellow-400' : 'border-gray-600')"></span>
      </div>
      <div class="min-h-[40px] mb-3 text-sm" aria-live="assertive">
        <p v-if="pinChecking" class="text-gray-400">กำลังตรวจรหัส...</p>
        <template v-else-if="pinError">
          <p class="text-red-400 font-semibold">{{ pinError }}</p>
          <p class="text-[11px] text-gray-500 mt-0.5">ผิด 5 ครั้ง ระบบจะล็อก 15 นาที</p>
        </template>
      </div>

      <KeyGrid :decimal="false" @press="pressPinKey" :class="{ 'opacity-50 pointer-events-none': pinChecking }" />

      <button type="button" @click="closePinModal" class="mt-4 w-full min-h-[44px] bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-xl text-sm font-medium transition">ยกเลิก</button>
    </div>
  </div>
  </Transition>
  <!-- 🤝 รายละเอียดคนยืมรายคน -->
  <Transition name="sheet">
    <div v-if="debtorDetailName" class="fixed inset-0 z-[70] bg-black/60 flex items-end justify-center" @click.self="debtorDetailName = ''">
      <div :ref="debtorSheet.panel" role="dialog" :aria-label="`รายการของ ${debtorDetailName}`" :style="debtorSheet.style.value" class="sheet-panel w-full max-w-[480px] max-h-[85vh] flex flex-col bg-brand-bg rounded-t-3xl border-t border-slate-700">
        <!-- ลากแถบนี้ลง หรือสะบัดลง เพื่อปิด -->
        <div class="sheet-handle flex items-center gap-3 px-5 pt-6 pb-3" v-on="debtorSheet.handlers">
          <div class="bg-violet-500/20 text-violet-400 p-2.5 rounded-xl text-xl">👤</div>
          <form v-if="renamingDebtor" @submit.prevent="renameDebtor" class="min-w-0 flex-1 flex gap-2">
            <input ref="renameInput" v-model="renameDraft" maxlength="120" aria-label="ชื่อใหม่" class="min-w-0 flex-1 rounded-xl bg-brand-card px-3 py-2 text-white outline-none border border-violet-500/60">
            <button type="submit" :disabled="pendingWrites > 0 || !renameDraft.trim()" class="rounded-xl bg-violet-600 px-3 text-sm font-bold text-white disabled:opacity-40">บันทึก</button>
          </form>
          <template v-else>
            <div class="min-w-0 flex-1 font-bold text-lg text-white truncate">{{ debtorDetailName }}</div>
            <button type="button" @click="startRenameDebtor" class="min-h-[40px] rounded-xl px-3 text-sm font-bold text-violet-300 hover:bg-violet-500/10" aria-label="แก้ไขชื่อ">✏️ แก้ชื่อ</button>
          </template>
          <button @click="renamingDebtor ? (renamingDebtor = false) : (debtorDetailName = '')" class="text-slate-400 hover:text-white font-bold p-2" :aria-label="renamingDebtor ? 'ยกเลิกแก้ชื่อ' : 'ปิด'">✕</button>
        </div>
        <div v-if="renamingDebtor" class="px-5 pb-3 -mt-1 text-[11px] text-slate-400">ชื่อใหม่จะเปลี่ยนในทุกรายการยืม คืน และตัดหนี้ของคนนี้<span v-if="renameMerges" class="text-yellow-300"> · มีชื่อ "{{ renameDraft.trim() }}" อยู่แล้ว จะรวมเป็นคนเดียวกัน</span></div>

        <div v-if="!debtorDetail" role="status" class="px-5 pb-8">
          <span class="sr-only">กำลังโหลดรายการ...</span>
          <div class="grid grid-cols-3 gap-2 mb-4"><div v-for="n in 3" :key="n" class="skeleton h-14"></div></div>
          <div v-for="n in 3" :key="n" class="skeleton h-20 mb-2"></div>
        </div>
        <template v-else>
          <div class="grid grid-cols-3 gap-2 px-5 pb-3">
            <div class="rounded-xl bg-violet-500/10 border border-violet-500/20 px-3 py-2">
              <div class="text-[10px] font-bold text-violet-300">ให้ยืมทั้งหมด</div>
              <div class="text-sm font-black text-white mt-0.5">{{ debtorDetail.totalLent.toLocaleString('th-TH') }} ฿</div>
            </div>
            <div class="rounded-xl bg-green-500/10 border border-green-500/20 px-3 py-2">
              <div class="text-[10px] font-bold text-green-400">คืนแล้ว</div>
              <div class="text-sm font-black text-green-300 mt-0.5">{{ debtorDetail.totalRepaid.toLocaleString('th-TH') }} ฿</div>
            </div>
            <div class="rounded-xl bg-yellow-500/10 border border-yellow-500/20 px-3 py-2">
              <div class="text-[10px] font-bold text-yellow-400">ค้างอยู่</div>
              <div class="text-sm font-black text-yellow-300 mt-0.5">{{ debtorDetail.remaining.toLocaleString('th-TH') }} ฿</div>
            </div>
          </div>
          <div v-if="debtorDetail.totalWrittenOff > 0" class="px-5 pb-2 text-xs text-slate-400">✂️ ตัดหนี้ไปแล้ว (ไม่เอาคืน) {{ debtorDetail.totalWrittenOff.toLocaleString('th-TH') }} ฿</div>
          <div v-if="debtorDetail.remaining > 0" class="px-5 pb-3">
            <button type="button" @click="writeOffDebt(debtorDetail.outstanding)" :disabled="pendingWrites > 0"
              class="w-full min-h-[44px] rounded-xl border border-slate-600 bg-slate-800/60 text-sm font-bold text-slate-200 hover:bg-slate-700 disabled:opacity-40">
              ✂️ ตัดหนี้ทั้งหมด {{ debtorDetail.remaining.toLocaleString('th-TH') }} ฿ (ไม่เอาคืนแล้ว)
            </button>
          </div>
          <div class="px-5 pb-2 text-[11px] text-slate-400">ยอดคืนที่ไม่ได้เลือกรายการยืมไว้ จะหักจากรายการยืมที่เก่าที่สุดก่อน</div>

          <div class="flex-1 overflow-y-auto px-5 pb-6 hide-scrollbar">
            <div v-if="debtorDetail.entries.length === 0" class="py-10 text-center text-slate-400">
              ยังไม่มีรายการยืมหรือคืน
              <button type="button" @click="removeDebtorPerson" :disabled="pendingWrites > 0" class="mt-4 block mx-auto min-h-[44px] rounded-xl border border-red-500/40 px-4 text-sm font-bold text-red-300 disabled:opacity-40">🗑️ ลบชื่อนี้ออกจากรายการ</button>
            </div>
            <div v-for="e in debtorDetail.entries" :key="e.id" class="rounded-2xl bg-brand-card border border-slate-700/50 p-4 mb-2">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <div class="text-sm font-bold" :class="e.type === 'ให้ยืมเงิน' ? 'text-violet-300' : (e.type === WRITE_OFF ? 'text-slate-300' : 'text-green-400')">
                    {{ e.type === 'ให้ยืมเงิน' ? '💸 ให้ยืม' : (e.type === WRITE_OFF ? '✂️ ตัดหนี้ (ไม่เอาคืนแล้ว)' : '💰 ได้คืน') }}
                  </div>
                  <div class="text-xs text-slate-300 mt-1">🗓️ {{ formatThaiDate(e.date) }} <span v-if="formatTime(e.time)">· {{ formatTime(e.time) }}</span></div>
                  <div v-if="e.type !== WRITE_OFF" class="text-xs text-slate-400 mt-0.5">บัญชี {{ e.account || '-' }}<span v-if="e.note && e.note !== '-'"> · {{ e.note }}</span></div>
                  <div v-if="e.repaysLoan" class="text-[11px] text-violet-300 mt-0.5">↳ หักรายการยืม {{ formatThaiDate(e.repaysLoan.date) }}<span v-if="formatTime(e.repaysLoan.time)"> · {{ formatTime(e.repaysLoan.time) }}</span></div>
                </div>
                <div class="text-right shrink-0">
                  <div class="font-black" :class="e.type === 'ให้ยืมเงิน' ? 'text-white' : (e.type === WRITE_OFF ? 'text-slate-400 line-through' : 'text-green-300')">{{ e.type === 'ได้คืนจากลูกหนี้' ? '+' : '' }}{{ e.amount.toLocaleString('th-TH') }} ฿</div>
                  <div v-if="e.type === 'ให้ยืมเงิน'" class="mt-1 text-[11px] font-bold rounded-md px-2 py-0.5 inline-block" :class="e.remaining > 0 ? 'bg-yellow-500/15 text-yellow-300' : 'bg-green-500/15 text-green-400'">
                    {{ e.remaining > 0 ? `ค้าง ${e.remaining.toLocaleString('th-TH')} ฿` : 'คืนครบ' }}
                  </div>
                </div>
              </div>
              <button v-if="receiptIds.has(String(e.id))" @click="openReceipt(e)" class="mt-2 text-xs font-bold text-sky-300 underline">📎 ดูรูปที่แนบ</button>
              <button v-if="e.type === 'ให้ยืมเงิน' && e.remaining > 0" type="button" @click="writeOffDebt([e])" :disabled="pendingWrites > 0"
                class="mt-2 min-h-[36px] text-xs font-bold text-slate-300 underline disabled:opacity-40">✂️ ตัดหนี้รายการนี้ {{ e.remaining.toLocaleString('th-TH') }} ฿</button>
              <button v-if="e.type === WRITE_OFF" type="button" @click="undoWriteOff(e)" :disabled="pendingWrites > 0"
                class="mt-2 min-h-[36px] text-xs font-bold text-sky-300 underline disabled:opacity-40">↩️ ยกเลิกการตัดหนี้</button>
            </div>
            <button v-if="debtorDetail.entries.length" type="button" @click="toggleHideDebtor" :disabled="pendingWrites > 0"
              class="mt-3 w-full min-h-[44px] rounded-xl border border-slate-600 text-sm font-bold text-slate-300 disabled:opacity-40">
              {{ isDebtorHidden ? '👁️ เลิกซ่อน แสดงชื่อนี้ในหน้าคนยืม' : '🙈 ซ่อนชื่อนี้ (รายการเดิมยังอยู่)' }}
            </button>
          </div>
        </template>
      </div>
    </div>
  </Transition>

  <Transition name="pop" @enter="growFromTap">
  <div v-if="receiptUrl" class="fixed inset-0 z-[80] bg-black/90 flex flex-col p-4" role="dialog" aria-label="รูปหลักฐาน">
    <button @click="receiptUrl = ''" class="self-end text-white font-bold text-lg p-2">✕ ปิด</button>
    <img :src="receiptUrl" alt="รูปหลักฐานรายจ่าย" class="pop-panel flex-1 min-h-0 w-full object-contain">
  </div>
  </Transition>
  <NumPadSheet />
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import liff from '@line/liff'
import FinanceTools from './components/FinanceTools.vue'
import KeyGrid from './components/KeyGrid.vue'
import NumberField from './components/NumberField.vue'
import NumPadSheet from './components/NumPadSheet.vue'
import ChipPicker from './components/ChipPicker.vue'
import { linkTarget } from './app-link.js'
import { loadAdminSession, saveAdminSession, clearAdminSession } from './admin-session.js'
import RollingNumber from './components/RollingNumber.vue'
import { rubberBand, changedIds, prefersReducedMotion, trackTap, tapPoint, growFromTap, useSheetDrag, useSwipe } from './motion.js'
import { createUpdateMonitor } from './update-monitor.js'
import { useCalendarSelection } from './calendar-selection.js'
import { savingPlan, billShares, dueLabel, sortByDue, isoDay } from './bill-plan.js'
import { debtorHistory, allocateRepayment, WRITE_OFF } from './debtor-history.js'
import { shrinkImage, MAX_UPLOAD_BYTES } from './shrink-image.js'

// Configuration
const LIFF_ID = '2010880429-sx53ElMd'
const API_BASE_URL = 'https://my-line-bot-self.vercel.app'

// State
const isAdminMode = ref(false)
const showPinModal = ref(false)
const enteredPin = ref('')
const pinError = ref('')
const pinShake = ref(false)
const pinChecking = ref(false)
// แป้นรหัสแอดมิน: ครบ 4 ตัวแล้วตรวจทันที ไม่ต้องกดยืนยัน
const pressPinKey = (key) => {
  if (pinChecking.value) return
  if (key === 'back') enteredPin.value = enteredPin.value.slice(0, -1)
  else if (/^\d$/.test(key) && enteredPin.value.length < 4) enteredPin.value += key
  if (key !== 'back') pinError.value = ''
  if (enteredPin.value.length === 4) verifyPin()
}
const closePinModal = () => {
  showPinModal.value = false
  enteredPin.value = ''
  pinError.value = ''
}
// พิมพ์จากคีย์บอร์ดได้ด้วย (คอมพิวเตอร์)
const onPinKeydown = (event) => {
  if (!showPinModal.value) return
  if (/^\d$/.test(event.key)) pressPinKey(event.key)
  else if (event.key === 'Backspace') pressPinKey('back')
  else if (event.key === 'Escape') closePinModal()
  else return
  event.preventDefault()
}
const currentTab = ref('home')
const navTabs = [
  { key: 'home', label: 'หน้าแรก', icon: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>' },
  { key: 'calendar', label: 'ปฏิทิน', icon: '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>' },
  { key: 'debtors', label: 'คนยืม', icon: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>' },
  { key: 'bills', label: 'บิล', icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/>' },
]
const tabIndex = computed(() => navTabs.findIndex(t => t.key === currentTab.value))
const formTabs = [{ key: 'expense', label: 'รายจ่าย' }, { key: 'income', label: 'รายรับ' }, { key: 'transfer', label: 'ย้ายเงิน' }, { key: 'bill', label: 'บิล' }, { key: 'debtor', label: 'คนยืม' }]
const appScroll = ref(null)
const pullDistance = ref(0)
const pullRefreshing = ref(false)
const isPulling = ref(false)
let pullStartY = null
const pullStyle = computed(() => ({
  transform: pullDistance.value ? `translateY(${pullDistance.value}px)` : undefined,
  transition: isPulling.value ? 'none' : undefined,
}))
const onPullStart = (event) => {
  if (currentTab.value !== 'home' || appScroll.value?.scrollTop > 1 || pullRefreshing.value || isLoading.value || isFormOpen.value || isSummaryOpen.value || showPinModal.value || financeBusy.value || event.touches.length !== 1) return
  pullStartY = event.touches[0].clientY
  isPulling.value = true
}
const onPullMove = (event) => {
  if (pullStartY === null) return
  if (appScroll.value?.scrollTop > 1) { onPullCancel(); return }
  pullDistance.value = rubberBand(Math.max(0, event.touches[0].clientY - pullStartY), 140)
}
const onPullEnd = async () => {
  if (pullStartY === null) return
  pullStartY = null
  isPulling.value = false
  if (pullDistance.value < 64) { pullDistance.value = 0; return }
  pullRefreshing.value = true
  pullDistance.value = 64
  try { await fetchMonthData() } finally { pullRefreshing.value = false; pullDistance.value = 0 }
}
const onPullCancel = () => { pullStartY = null; isPulling.value = false; if (!pullRefreshing.value) pullDistance.value = 0 }
const isFormOpen = ref(false)
const isSummaryOpen = ref(false)
const isLoading = ref(true)
const userId = ref('admin')
const pendingWrites = ref(0)
const financeTools = ref(null)
const financeBusy = ref(false)
const financeRevision = ref(0)
const financeAdminPin = ref('')
const financeMonth = computed(() => viewDate.value.getFullYear() + '-' + String(viewDate.value.getMonth() + 1).padStart(2, '0'))
// โทเคนจำเครื่อง ใช้แทน PIN เมื่อมี
const adminSession = ref('')
const deviceStorage = () => window.localStorage
const adminHeaders = () => adminSession.value ? { 'X-Admin-Session': adminSession.value } : { 'X-Admin-Pin': financeAdminPin.value }
const financeHeaders = () => isAdminMode.value ? adminHeaders() : { Authorization: 'Bearer ' + (liff.getAccessToken() || '') }
const updateState = ref('')
const lineDisplayName = ref('')
const records = ref([])
const totalBalance = ref(0)
const totalExpense = ref(0)
const totalIncome = ref(0)
const accountBalances = ref({})
const debtorsData = ref({})
const debtorPeople = ref([])
// ชื่อที่ซ่อนไว้: ไม่แสดงในหน้าคนยืมและตอนให้ยืม แต่รายการเดิมยังอยู่ครบ
const hiddenDebtors = ref([])
const showHiddenDebtors = ref(false)
// ตัวเลือกในฟอร์มจดเงิน (แสดงเป็นปุ่ม แตะครั้งเดียวเลือกได้)
const baseAccountOptions = [
  { value: 'กสิกร', label: '🟢 กสิกร' }, { value: 'กรุงไทย', label: '🔵 กรุงไทย' },
  { value: 'TrueMoney', label: '🟠 TrueMoney' }, { value: 'ShopeeWallet', label: '🛍️ ShopeeWallet' },
  { value: 'เงินสด', label: '💵 เงินสด' },
]
// หมวดหมู่/บิล/บัญชีที่ผู้ใช้แต่ละคนเพิ่มเอง (มาจาก /api/data)
const customCategories = ref({ expense: [], income: [], bill: [], account: [] })
const customKinds = [
  { kind: 'expense', title: 'หมวดรายจ่าย' }, { kind: 'income', title: 'หมวดรายรับ' },
  { kind: 'bill', title: 'บิล' }, { kind: 'account', title: 'บัญชี' },
]
// ปุ่มสุดท้ายในแต่ละรายการ: แตะแล้วเปิดช่องพิมพ์ชื่อใหม่
const NEW_ITEM = '__new__'
const newItem = ref(null) // { kind, target }
const newItemName = ref('')
const newItemField = ref(null)
const savingNewItem = ref(false)
const withCustom = (base, kind, extraNames = []) => {
  const seen = new Set()
  const out = []
  const add = (value, label) => {
    const key = String(value || '').trim().toLowerCase()
    if (!key || key === '-' || seen.has(key)) return
    seen.add(key); out.push({ value, label })
  }
  base.forEach(o => add(o.value, o.label))
  ;(customCategories.value[kind] || []).forEach(c => add(c.name, c.name))
  extraNames.forEach(n => add(n, n))
  return out
}
// บัญชีที่มียอดอยู่แล้ว (เช่นจดผ่าน LINE) ก็เลือกได้ด้วย
const accountOptions = computed(() => [
  ...withCustom(baseAccountOptions, 'account', Object.keys(accountBalances.value).filter(a => a !== 'รอระบุบัญชี')),
  { value: NEW_ITEM, label: '➕ เพิ่มบัญชี...' },
])
const categoryChoices = {
  expense: [['อาหาร', '🍔 อาหาร'], ['เดินทาง', '🚗 เดินทาง'], ['BTS', '🚆 BTS'], ['ช้อปปิ้ง', '🛍️ ช้อปปิ้ง'], ['ทั่วไป', 'ทั่วไป']],
  income: [['เงินเดือน', '💰 เงินเดือน'], ['จากพ่อ', '👨 จากพ่อ'], ['จากแม่', '👩 จากแม่'], ['อื่นๆ', 'อื่นๆ']],
  bill: [['ShopeePay', '🧡 ShopeePay'], ['SEasyCash', '💸 SEasyCash'], ['SPayExtra', '💳 SPayExtra'], ['Internet', '🌐 Internet'], ['ค่าทำฟัน', '🦷 ค่าทำฟัน'], ['ประกันสังคม', '🏥 ประกันสังคม'], ['บิลอื่นๆ', 'บิลอื่นๆ']],
}
const debtorActionOptions = [{ value: 'lend', label: '📤 ให้เพื่อนยืม' }, { value: 'repay', label: '📥 เพื่อนคืนเงิน' }]
const billStatusOptions = [{ value: 'ยังไม่จ่าย', label: '⏳ ค้างชำระ' }, { value: 'จ่ายแล้ว', label: '✅ จ่ายแล้ว' }]
const newDebtorPerson = ref('')
const savingDebtorPerson = ref(false)
const simulatedIncome = ref(0)
const simulatedIncomeInput = ref('')
const isLocked = ref(false)
const viewDate = ref(new Date())
const currentDate = new Date()
const thMonths = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']
const thDays = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัส', 'ศุกร์', 'เสาร์']

const toastMsg = ref('')
const isError = ref(false)

// Form State
const formType = ref('expense')
const formAmount = ref('')
const amountField = ref(null)
const formAccount = ref('')
const formCategory = ref('')
const formNote = ref('')
const selectedReceipt = ref(null)
const receiptInput = ref(null)
const receiptIds = ref(new Set())
const receiptUrl = ref('')
// รายละเอียดคนยืมรายคน: ดึงรายการทุกเดือนจาก /api/finance/records แล้วเก็บไว้จนกว่าข้อมูลจะเปลี่ยน
const debtorDetailName = ref('')
const debtorRecords = ref(null)
const debtorDetailLoading = ref(false)
const debtorSheet = useSheetDrag(() => { debtorDetailName.value = '' })
const debtorDetail = computed(() =>
  debtorDetailName.value && debtorRecords.value ? debtorHistory(debtorRecords.value, debtorDetailName.value) : null
)
const formatThaiDate = (date) => {
  const [d, m, y] = String(date || '').split('/').map(Number)
  if (!d || !m || !y) return date || '-'
  return `${d} ${thMonths[m - 1]} ${String(y + 543).slice(-2)}`
}
const formatIsoDate = (iso) => formatThaiDate(String(iso || '').split('-').reverse().join('/'))
const formatTime = (time) => (time && time !== '-' ? String(time).slice(0, 5) + ' น.' : '')
const loadDebtorRecords = async () => {
  if (debtorRecords.value || debtorDetailLoading.value) return true
  debtorDetailLoading.value = true
  try {
    const res = await fetch(`${API_BASE_URL}/api/finance/records?user_id=${encodeURIComponent(userId.value)}`, { headers: financeHeaders() })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.message || 'โหลดรายการไม่สำเร็จ')
    debtorRecords.value = data.records || []
    return true
  } catch (e) {
    showToast('❌ ' + e.message, true)
    return false
  } finally {
    debtorDetailLoading.value = false
  }
}
const openDebtorDetail = async (name) => {
  debtorSheet.reset()
  debtorDetailName.value = name
  if (!(await loadDebtorRecords())) debtorDetailName.value = ''
}

const formBillStatus = ref('ยังไม่จ่าย')
const formDueDate = ref('')
const editingBillId = ref(null)
// ตั้ง/แก้วันที่ต้องจ่ายจากรายการบิลค้าง
const dueEditId = ref(null)
const dueDraft = ref('')
const formSourceAcc = ref('')
const formDestAcc = ref('')
const formTransferFee = ref('')
const formDebtorAction = ref('lend')
const formDebtorName = ref('')

// ตอนจด "เพื่อนคืนเงิน" ให้เลือกว่าเงินที่คืนเป็นของรายการยืมไหน
const formRepaysIds = ref([])
const repayLoans = computed(() =>
  formType.value === 'debtor' && formDebtorAction.value === 'repay' && formDebtorName.value && debtorRecords.value
    ? debtorHistory(debtorRecords.value, formDebtorName.value).outstanding
    : []
)
// เลือกได้หลายรายการ: ยอดคืนจะหักรายการที่เลือกซึ่งเก่าที่สุดก่อน
const selectedRepayLoans = computed(() => repayLoans.value.filter(l => formRepaysIds.value.includes(String(l.id))))
const selectedRepayTotal = computed(() =>
  Math.round(selectedRepayLoans.value.reduce((sum, l) => sum + l.remaining, 0) * 100) / 100
)
const repayAllocation = computed(() => allocateRepayment(repayLoans.value, formRepaysIds.value, formAmount.value))
const repayPartFor = (loan) => repayAllocation.value.find(p => String(p.id) === String(loan.id))?.amount || 0
const toggleRepayLoan = (loan) => {
  const id = String(loan.id)
  formRepaysIds.value = formRepaysIds.value.includes(id)
    ? formRepaysIds.value.filter(x => x !== id)
    : [...formRepaysIds.value, id]
  formAmount.value = selectedRepayTotal.value || ''
}
watch([formType, formDebtorAction, formDebtorName], () => {
  formRepaysIds.value = []
  if (formType.value === 'debtor' && formDebtorAction.value === 'repay' && formDebtorName.value) loadDebtorRecords()
})
watch(repayLoans, loans => {
  if (loans.length === 1 && !formRepaysIds.value.length) toggleRepayLoan(loans[0])
})
watch(debtorRecords, value => {
  if (value === null && (debtorDetailName.value || (formType.value === 'debtor' && formDebtorAction.value === 'repay' && formDebtorName.value))) {
    loadDebtorRecords()
  }
})

const openAdminMode = () => {
  enteredPin.value = ''
  pinError.value = ''
  showPinModal.value = true
}

// ส่ง PIN ให้ backend ตรวจ เพราะ PIN ที่ฝังไว้ในหน้าเว็บใครก็เปิดดูได้
// ได้ข้อมูลเดือนนี้กลับมาพร้อมกัน จึงแสดงได้เลยโดยไม่ต้องโหลดซ้ำ
const checkAdminPin = async (pinStr) => {
  const key = wantedMonth.value
  const m = String(viewDate.value.getMonth() + 1).padStart(2, '0')
  const y = String(viewDate.value.getFullYear()).slice(-2)
  const res = await fetch(`${API_BASE_URL}/api/data?month=${m}/${y}&user_id=admin`, { headers: { 'X-Admin-Pin': pinStr } })
  const data = await res.json().catch(() => null)
  if (res.ok && data) return { key, data }
  return { error: data?.message || 'รหัส PIN ไม่ถูกต้อง' }
}

const enterAdminMode = () => {
  showPinModal.value = false
  isLocked.value = false
  isAdminMode.value = true
  userId.value = 'admin'
}

// ขอโทเคนจำเครื่องไว้ใช้ครั้งหน้า ทำเบื้องหลัง ถ้าไม่สำเร็จก็ใช้ PIN ต่อได้ตามเดิม
const rememberDevice = async (pinStr) => {
  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/session`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Admin-Pin': pinStr },
      body: JSON.stringify({ user_id: 'admin' })
    })
    if (!res.ok) return
    const data = await res.json()
    if (!data.session || !isAdminMode.value) return
    adminSession.value = data.session
    financeAdminPin.value = ''
    saveAdminSession(deviceStorage, data.session, data.expires)
  } catch { /* ครั้งหน้าใส่ PIN ใหม่ */ }
}

// เครื่องที่เคยเข้าแล้ว: เข้าได้เลยไม่ต้องใส่ PIN
const resumeAdmin = () => {
  adminSession.value = loadAdminSession(deviceStorage)
  if (!adminSession.value) return false
  enterAdminMode()
  fetchMonthData()
  return true
}

const signOutAdmin = () => {
  if (pendingWrites.value > 0 || !window.confirm('ออกจากโหมดแอดมินในเครื่องนี้?\nครั้งหน้าต้องใส่ PIN ใหม่')) return
  clearAdminSession(deviceStorage)
  window.location.reload()
}

const verifyPin = async () => {
  const pinStr = enteredPin.value
  if (pinStr.length !== 4 || pinChecking.value) return
  let result
  pinChecking.value = true
  try {
    result = await checkAdminPin(pinStr)
  } catch (e) {
    result = { error: 'ขาดการเชื่อมต่อกับเซิร์ฟเวอร์ ลองใหม่อีกครั้ง' }
  } finally {
    pinChecking.value = false
  }
  // กดยกเลิกระหว่างรอตรวจ: ไม่ต้องเข้าโหมดแอดมิน
  if (!showPinModal.value) return
  if (!result.error) {
    financeAdminPin.value = pinStr
    enteredPin.value = ''
    pinError.value = ''
    enterAdminMode()
    fetchSequence++
    isLoading.value = false
    loadFailed.value = false
    monthCache.clear()
    acceptMonthData(result.data, result.key)
    void rememberDevice(pinStr)
    showToast('🔓 เข้าสู่โหมดแอดมินสำเร็จ')
  } else {
    pinError.value = result.error
    enteredPin.value = ''
    pinShake.value = false
    requestAnimationFrame(() => { pinShake.value = true })
    setTimeout(() => { pinShake.value = false }, 450)
  }
}

// Helpers
let toastTimer
const showToast = (msg, error = false) => {
  toastMsg.value = msg; isError.value = error
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toastMsg.value = '' }, 2500)
}
const celebration = ref('')
let celebrationTimer
const celebrate = (msg) => {
  celebration.value = msg
  clearTimeout(celebrationTimer)
  celebrationTimer = setTimeout(() => { celebration.value = '' }, 1700)
}
const isExpense = (t) => t.includes('รายจ่าย') || t === 'ให้ยืมเงิน'
const isIncome = (t) => t === 'รายรับ' || t === 'ได้คืนจากลูกหนี้'

// Computed Properties
const monthDisplay = computed(() => `${thMonths[viewDate.value.getMonth()]} ${(viewDate.value.getFullYear() + 543).toString().slice(-2)}`)
const formDateDisplay = computed(() => `📅 วัน${thDays[currentDate.getDay()]}ที่ ${currentDate.getDate()} ${thMonths[currentDate.getMonth()]} ${(currentDate.getFullYear() + 543).toString().slice(-2)}`)

const formIcon = computed(() => {
  if (formType.value === 'expense') return '↑'
  if (formType.value === 'income') return '↓'
  if (formType.value === 'transfer') return '⇄'
  if (formType.value === 'debtor') return '🤝'
  return '🧾'
})
const formIconColor = computed(() => {
  if (formType.value === 'expense') return 'text-red-500'
  if (formType.value === 'income') return 'text-green-500'
  if (formType.value === 'transfer') return 'text-yellow-500'
  if (formType.value === 'debtor') return 'text-violet-500'
  return 'text-orange-500'
})

// หน้ารายวัน (กรองบิลค้างชำระออก)
const groupedRecords = computed(() => {
  const groups = {}
  
  records.value.forEach(item => {
    if (!item.date) return
    if (item.type === 'รายจ่ายต้องชำระต่อเดือน' && item.status === 'ยังไม่จ่าย') return
    
    const parts = item.date.split('/')
    const day = parseInt(parts[0], 10)
    const month = parseInt(parts[1], 10)
    const year = parts[2]
    const standardDateKey = `${day}/${month}/${year}`

    if (!groups[standardDateKey]) {
      groups[standardDateKey] = {
        date: standardDateKey,
        day: day,
        expense: 0,
        income: 0,
        items: []
      }
    }

    groups[standardDateKey].items.push(item)

    const amt = parseFloat(item.amount) || 0
    if (item.type === 'รายจ่าย' || item.type === 'รายจ่ายต้องชำระต่อเดือน' || item.type === 'ให้ยืมเงิน') {
      groups[standardDateKey].expense += amt
    } else if (item.type === 'รายรับ' || item.type === 'ได้คืนจากลูกหนี้') {
      groups[standardDateKey].income += amt
    }
  })

  Object.values(groups).forEach(group => {
    group.items.sort((a, b) => (b.time || '').localeCompare(a.time || ''))
  })

  return Object.values(groups).sort((a, b) => b.day - a.day)
})

// Debtors
// รายการคนยืม: ไม่ลบชื่อออกแม้ยอดจะเหลือ 0
// เพื่อให้เห็นว่าใครคืนเงินแล้ว และเหลือเท่าไร
const debtorRepayments = computed(() => {
  const result = {}

  records.value.forEach(r => {
    if (r.type !== 'ได้คืนจากลูกหนี้' || !r.category) return

    const amount = parseFloat(r.amount) || 0
    result[r.category] = (result[r.category] || 0) + amount
  })

  return result
})

const totalDebtors = computed(() =>
  Object.values(debtorsData.value).reduce((a, b) => a + (parseFloat(b) || 0), 0)
)

const debtorsList = computed(() => {
  const names = new Set([
    ...Object.keys(debtorsData.value || {}),
    ...records.value
      .filter(r => r.type === 'ให้ยืมเงิน' || r.type === 'ได้คืนจากลูกหนี้')
      .map(r => r.category)
      .filter(Boolean)
  ])

  return [...names]
    .map(name => {
      const remaining = Math.max(0, parseFloat(debtorsData.value?.[name]) || 0)
      const repaid = debtorRepayments.value[name] || 0

      return {
        name,
        amount: remaining,
        repaid
      }
    })
    .sort((a, b) => {
      // คนที่ยังค้างให้ขึ้นก่อน คนที่คืนครบแล้วอยู่ด้านล่าง
      if ((a.amount > 0) !== (b.amount > 0)) return a.amount > 0 ? -1 : 1
      return a.name.localeCompare(b.name, 'th')
    })
})

// รายชื่อที่ยังมียอดค้าง สำหรับ dropdown ตอนเลือก "เพื่อนคืนเงินให้แล้ว"
const debtorsForRepay = computed(() =>
  debtorsList.value.filter(d => d.amount > 0)
)
const repayPeopleOptions = computed(() => debtorsForRepay.value.map(d => ({ value: d.name, label: d.name, hint: `ค้าง ${d.amount.toLocaleString('th-TH')} ฿` })))
const hiddenDebtorSet = computed(() => new Set(hiddenDebtors.value))
const visibleDebtorPeople = computed(() => debtorPeople.value.filter(name => !hiddenDebtorSet.value.has(name)))
const visibleDebtorsList = computed(() => debtorsList.value.filter(d => !hiddenDebtorSet.value.has(d.name)))
const lendPeopleOptions = computed(() => visibleDebtorPeople.value.map(name => ({ value: name, label: name })))
const categoryOptions = computed(() => {
  const base = (categoryChoices[formType.value] || []).map(([value, label]) => ({ value, label }))
  if (!base.length) return []
  // หมวดที่ไม่อยู่ในรายการ (เช่นตอนแก้ไขบิลเก่า) ยังแสดงให้เห็นว่าเลือกอยู่
  const current = formCategory.value && formCategory.value !== NEW_ITEM ? [formCategory.value] : []
  return [
    ...withCustom(base, formType.value, current),
    { value: NEW_ITEM, label: formType.value === 'bill' ? '➕ เพิ่มบิล...' : '➕ เพิ่มหมวด...' },
  ]
})
const newItemTitle = computed(() => newItem.value
  ? { expense: 'เพิ่มหมวดรายจ่ายใหม่', income: 'เพิ่มหมวดรายรับใหม่', bill: 'เพิ่มบิลใหม่', account: 'เพิ่มบัญชีใหม่' }[newItem.value.kind]
  : '')
// เปลี่ยนแท็บแล้ว หมวดของแท็บเดิม (เช่น อาหาร) ไม่ควรติดไปเป็นหมวดรายรับ
// แต่ชื่อบิลที่ตั้งเองตอนแก้ไขบิลไม่อยู่ในรายการ จึงไม่ถูกล้าง
watch(formType, (type, oldType) => {
  newItem.value = null
  const names = (kind) => [...(categoryChoices[kind] || []).map(([value]) => value), ...(customCategories.value[kind] || []).map(c => c.name)]
  const belongsToOld = names(oldType).includes(formCategory.value)
  const belongsToNew = names(type).includes(formCategory.value)
  if (belongsToOld && !belongsToNew) formCategory.value = ''
})
// เลือกต้นทางเป็นบัญชีเดียวกับปลายทาง ให้ล้างปลายทางเพื่อเลือกใหม่
watch(formSourceAcc, value => { if (value && value === formDestAcc.value) formDestAcc.value = '' })

// Bills
const thisMonthEnd = isoDay(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0))
const billsData = computed(() => {
  const bills = records.value.filter(r => r.type === 'รายจ่ายต้องชำระต่อเดือน').reverse()
  const unpaid = sortByDue(bills.filter(b => b.status === 'ยังไม่จ่าย'))
  const paid = bills.filter(b => b.status !== 'ยังไม่จ่าย')
  const totalUnpaid = unpaid.reduce((sum, b) => sum + b.amount, 0)
  const totalPaid = paid.reduce((sum, b) => sum + b.amount, 0)
  
  const effectiveBalance = totalBalance.value + simulatedIncome.value
  const remainingToSave = totalUnpaid - effectiveBalance
  
  // บิลค้างและเงินคงเหลือเป็นยอดปัจจุบันเสมอ จึงนับจากวันนี้ ไม่ว่ากำลังดูเดือนไหน
  const plan = savingPlan(unpaid, effectiveBalance, currentDate, thisMonthEnd)

  const shares = billShares(unpaid, effectiveBalance, currentDate, thisMonthEnd)
  const sharesPerDay = [...shares.values()].reduce((sum, share) => sum + share.perDay, 0)

  return { unpaid, paid, totalUnpaid, totalPaid, remainingToSave, plan, shares, sharesPerDay }
})

// Calendar Calculations
const calData = computed(() => {
  const daysInMonth = new Date(viewDate.value.getFullYear(), viewDate.value.getMonth() + 1, 0).getDate()
  const isCurrentMonth = (viewDate.value.getMonth() === currentDate.getMonth() && viewDate.value.getFullYear() === currentDate.getFullYear())
  const upToDay = isCurrentMonth ? currentDate.getDate() : daysInMonth

  let currentGapReal = billsData.value.totalUnpaid - totalBalance.value
  let dailyS = new Array(upToDay + 1).fill(0)
  
  records.value.forEach(r => {
    if (r.status === 'ยังไม่จ่าย') return
    let day = parseInt(r.date.split('/')[0])
    if (day >= 1 && day <= upToDay) {
      if (isIncome(r.type)) dailyS[day] += r.amount
      else if (isExpense(r.type)) dailyS[day] -= r.amount
    }
  })

  let sumS = dailyS.reduce((a,b) => a+b, 0)
  let currentRunningGap = Math.max(0, currentGapReal + sumS)
  let calendarData = []

  for (let i = 1; i <= upToDay; i++) {
    let targetForDay = currentRunningGap > 0 ? currentRunningGap / (daysInMonth - i + 1) : 0
    let actualS = dailyS[i]
    let newGap = Math.max(0, currentRunningGap - actualS)
    let effectiveNewGap = i === upToDay ? Math.max(0, newGap - simulatedIncome.value) : newGap
    let nextTarget = (effectiveNewGap > 0 && daysInMonth - i > 0) ? effectiveNewGap / (daysInMonth - i) : 0

    calendarData.push({
      day: i, target: targetForDay, actual: actualS, diff: actualS - targetForDay,
      nextTarget, isPast: i < upToDay, isToday: i === upToDay
    })
    currentRunningGap = newGap
  }

  const tomorrow = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate() + 1)
  const planFrom = (day, balance) => savingPlan(billsData.value.unpaid, balance, day, thisMonthEnd).perDay
  const tomorrowTarget = planFrom(tomorrow, totalBalance.value + simulatedIncome.value)
  // เป้าวันนี้และพรุ่งนี้คิดตามวันครบกำหนดของบิล (วันนี้คิดจากเงินที่มีตอนต้นวัน)
  if (isCurrentMonth) {
    const today = calendarData[upToDay - 1]
    today.target = planFrom(currentDate, totalBalance.value - today.actual)
    today.diff = today.actual - today.target
    today.nextTarget = tomorrowTarget
  }

  let displayGap = Math.max(0, currentGapReal - simulatedIncome.value)
  let nextTargetTommorow = tomorrowTarget

  return { calendarData, displayGap, nextTargetTommorow, currentGapReal, isCurrentMonth }
})

// Grid ปฏิทิน
const calendarGrid = computed(() => {
  const year = viewDate.value.getFullYear()
  const month = viewDate.value.getMonth()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const firstDay = new Date(year, month, 1).getDay()

  const grid = []
  for (let i = 0; i < firstDay; i++) {
    grid.push({ empty: true })
  }

  const dataMap = {}
  calData.value.calendarData.forEach(d => { dataMap[d.day] = d })

  for (let i = 1; i <= daysInMonth; i++) {
    grid.push({
      empty: false,
      day: i,
      data: dataMap[i] || null,
      isToday: i === currentDate.getDate() && month === currentDate.getMonth() && year === currentDate.getFullYear()
    })
  }
  return grid
})

const { selectedDayInfo, openDayInfo } = useCalendarSelection(calendarGrid, viewDate)

// Summary Calculations
const showAllSummaryCategories = ref(false)
const summaryMoney = (value) => Number(value || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const summaryAccountIcon = (account) => ({ 'กสิกร': '🟢', 'กรุงไทย': '🔵', TrueMoney: '🟠', ShopeeWallet: '🛍️', 'เงินสด': '💵' }[account] || '💳')
const daysDivisor = computed(() => {
  const daysInMonth = new Date(viewDate.value.getFullYear(), viewDate.value.getMonth() + 1, 0).getDate()
  return (viewDate.value.getMonth() === currentDate.getMonth() && viewDate.value.getFullYear() === currentDate.getFullYear()) ? currentDate.getDate() : daysInMonth
})
const totalGeneralExp = computed(() => records.value.filter(r => r.type === 'รายจ่าย').reduce((s,r) => s+r.amount, 0))
const avgDailyTotal = computed(() => totalExpense.value / Math.max(1, daysDivisor.value))
const avgDailyGeneral = computed(() => totalGeneralExp.value / Math.max(1, daysDivisor.value))
const maxVal = computed(() => Math.max(totalIncome.value, totalExpense.value))
const incWidth = computed(() => maxVal.value > 0 ? (totalIncome.value / maxVal.value) * 100 : 0)
const expWidth = computed(() => maxVal.value > 0 ? (totalExpense.value / maxVal.value) * 100 : 0)

const sortedCategories = computed(() => {
  let catMap = {}
  records.value.forEach(r => {
    if (r.status !== 'ยังไม่จ่าย' && isExpense(r.type)) {
      let c = r.category || 'ไม่ระบุ'
      catMap[c] = (catMap[c] || 0) + r.amount
    }
  })
  return Object.entries(catMap).sort((a,b) => b[1]-a[1]).map(c => {
    let div = ['ShopeePay', 'SEasyCash', 'SPayExtra', 'Internet', 'ค่าทำฟัน', 'ประกันสังคม', 'บิลอื่นๆ'].includes(c[0]) ? new Date(viewDate.value.getFullYear(), viewDate.value.getMonth() + 1, 0).getDate() : daysDivisor.value
    return { name: c[0], amount: c[1], percent: (totalExpense.value > 0 ? Math.round((c[1]/totalExpense.value)*100) : 0), avg: c[1]/Math.max(1, div) }
  })
})

// Action Methods
const applySimulation = () => { simulatedIncome.value = simulatedIncomeInput.value || 0 }
const clearSimulation = () => { simulatedIncome.value = 0; simulatedIncomeInput.value = '' }

// เดือนที่เคยเปิดแล้วแสดงทันทีจากความจำ แล้วค่อยดึงข้อมูลล่าสุดมาแทน
const monthCache = new Map()
const wantedMonth = computed(() => `${userId.value || 'admin'}|${viewDate.value.getFullYear()}-${viewDate.value.getMonth()}`)
const shownMonth = ref('') // เดือนของข้อมูลที่อยู่บนจอจริง ๆ
const loadFailed = ref(false)
const loadingSlow = ref(false)
const showSkeleton = computed(() => isLoading.value && shownMonth.value !== wantedMonth.value)
const monthDirection = ref(1)
const freshIds = ref(new Set())
const balanceDelta = ref(null)
let deltaTimer
let fetchSequence = 0

const changeMonth = (dir) => {
  const d = new Date(viewDate.value)
  d.setDate(1) // กันวันที่ 31 กระโดดข้ามเดือนที่สั้นกว่า
  d.setMonth(d.getMonth() + dir)
  monthDirection.value = dir
  viewDate.value = d
  fetchMonthData(true)
}
const monthSwipe = useSwipe(changeMonth, () => onPullCancel())
const balanceCard = ref(null)

// การ์ดยอดเงินใบเดียวกันเคลื่อนจากหน้าแรกไปอยู่ในหน้าสรุป
const moveSharedCard = (el, opening) => {
  const card = el.querySelector('[data-shared-balance]')
  if (!card || !balanceCard.value?.offsetParent || prefersReducedMotion()) return
  const box = card.getBoundingClientRect()
  if (box.bottom < 0) return
  const running = getComputedStyle(card).transform
  const shift = new DOMMatrixReadOnly(running)
  const home = balanceCard.value.getBoundingClientRect()
  const away = `translate(${home.left - box.left + shift.m41}px, ${home.top - box.top + shift.m42}px)`
  card.getAnimations().forEach(a => a.cancel())
  card.animate([{ transform: opening ? away : running }, { transform: opening ? 'none' : away }],
    { duration: opening ? 420 : 240, easing: 'cubic-bezier(.22,1,.36,1)', fill: opening ? 'none' : 'forwards' })
}
const onSummaryEnter = (el) => moveSharedCard(el, true)
const onSummaryLeave = (el) => moveSharedCard(el, false)

const applyMonthData = (data, key) => {
  const next = (data.records || []).map(row => ({
    id: row.id,
    date: row.date,
    time: row.time,
    type: row.type,
    amount: row.amount,
    category: row.category,
    account: row.account,
    note: row.note,
    status: row.status,
    due_date: row.due_date || null
  }))
  const nextBalance = data.total_balance || 0
  // เดือนเดิมที่ข้อมูลเปลี่ยน: ชี้ให้เห็นว่ารายการไหนใหม่ และยอดขยับไปเท่าไร
  if (shownMonth.value === key) {
    const added = changedIds(records.value, next)
    if (added.size) freshIds.value = added
    const amount = Math.round((nextBalance - totalBalance.value) * 100) / 100
    if (amount) {
      balanceDelta.value = { id: Date.now(), amount }
      clearTimeout(deltaTimer)
      deltaTimer = setTimeout(() => { balanceDelta.value = null }, 3000)
    }
  } else {
    freshIds.value = new Set()
    balanceDelta.value = null
  }
  records.value = next
  totalBalance.value = nextBalance
  totalExpense.value = data.total_expense || 0
  totalIncome.value = data.total_income || 0
  accountBalances.value = data.account_balances || {}
  debtorsData.value = data.debtors || {}
  debtorPeople.value = data.debtor_people || []
  hiddenDebtors.value = data.hidden_debtors || []
  customCategories.value = { expense: [], income: [], bill: [], account: [], ...(data.custom_categories || {}) }
  shownMonth.value = key
}

const acceptMonthData = (data, key) => {
  monthCache.set(key, data)
  applyMonthData(data, key)
  financeRevision.value++
  debtorRecords.value = null
  // ไม่ต้องรอรายการรูปใบเสร็จ ให้แสดงยอดและรายการได้ทันที
  void loadReceiptIds()
}

const fetchMonthData = async (useCache = false) => {
  const currentUserId = userId.value ? userId.value : 'admin'
  const key = wantedMonth.value
  const sequence = ++fetchSequence
  // เรียกหลังบันทึก/ลบ/รีเฟรช: ยอดเดือนอื่นอาจเปลี่ยนด้วย จึงทิ้งของเก่า
  if (useCache !== true) monthCache.clear()

  isLoading.value = true
  loadFailed.value = false
  loadingSlow.value = false
  const slowTimer = setTimeout(() => { if (sequence === fetchSequence) loadingSlow.value = true }, 2500)
  if (monthCache.has(key)) applyMonthData(monthCache.get(key), key)
  const m = String(viewDate.value.getMonth() + 1).padStart(2, '0')
  const y = String(viewDate.value.getFullYear()).slice(-2)

  try {
    const res = await fetch(`${API_BASE_URL}/api/data?month=${m}/${y}&user_id=${encodeURIComponent(currentUserId)}`, { headers: financeHeaders() })
    if (sequence !== fetchSequence) return
    if (res.status === 401) {
      const data = await res.json().catch(() => ({}))
      monthCache.clear()
      loadFailed.value = shownMonth.value !== key
      showToast('🔒 ' + (data.message || 'กรุณาเข้าสู่ระบบอีกครั้ง'), true)
      if (isAdminMode.value) {
        adminSession.value = ''
        clearAdminSession(deviceStorage)
        financeAdminPin.value = ''
        isAdminMode.value = false
        isLocked.value = true
        showPinModal.value = true
      }
      return
    }
    if (!res.ok) throw new Error()
    const data = await res.json()
    // เปลี่ยนเดือนไปแล้วระหว่างรอ: ไม่เอาข้อมูลเดือนเก่ามาทับ
    if (sequence !== fetchSequence) return

    acceptMonthData(data, key)
  } catch (e) {
    if (sequence !== fetchSequence) return
    loadFailed.value = shownMonth.value !== key
    showToast('❌ ขาดการเชื่อมต่อกับเซิร์ฟเวอร์', true)
  } finally {
    clearTimeout(slowTimer)
    if (sequence === fetchSequence) isLoading.value = false
  }
}

const loadReceiptIds = async () => {
  receiptIds.value = new Set()
  if (!lineDisplayName.value && !isAdminMode.value) return
  try {
    const res = await fetch(`${API_BASE_URL}/api/receipts?user_id=${encodeURIComponent(userId.value)}`, { headers: financeHeaders() })
    if (!res.ok) return
    const data = await res.json()
    receiptIds.value = new Set((data.record_ids || []).map(String))
  } catch (e) { /* The expense list remains available if attachments cannot load. */ }
}

const openReceipt = async (item) => {
  try {
    const res = await fetch(`${API_BASE_URL}/api/receipts/${item.id}?user_id=${encodeURIComponent(userId.value)}`, { headers: financeHeaders() })
    const data = await res.json()
    if (!res.ok || !data.url) throw new Error(data.message || 'เปิดรูปไม่สำเร็จ')
    receiptUrl.value = data.url
  } catch (e) { showToast('❌ ' + e.message, true) }
}

const clearReceipt = () => {
  selectedReceipt.value = null
  if (receiptInput.value) receiptInput.value.value = ''
}

const onReceiptSelected = async (event) => {
  const picked = event.target.files?.[0]
  if (!picked) return clearReceipt()
  // รูปจากมือถือที่ใหญ่เกินจะถูกย่อก่อนส่ง
  const file = ['image/jpeg', 'image/png', 'image/webp'].includes(picked.type) ? await shrinkImage(picked).catch(() => picked) : null
  if (!file || file.size > MAX_UPLOAD_BYTES) {
    clearReceipt()
    showToast('❌ เลือกรูป JPG, PNG หรือ WebP ขนาดไม่เกิน 4 MB', true)
    return
  }
  selectedReceipt.value = file
}

const deleteRecord = async (item) => {
  pendingWrites.value++
  // เอาออกจากจอทันที ถ้าลบไม่สำเร็จค่อยใส่กลับที่เดิม
  const month = shownMonth.value
  const at = records.value.findIndex(row => row.id === item.id)
  const removed = at >= 0 ? records.value.splice(at, 1)[0] : null
  const putBack = () => {
    if (removed && shownMonth.value === month && !records.value.some(row => row.id === removed.id)) records.value.splice(at, 0, removed)
  }
  try {
    const res = await fetch(`${API_BASE_URL}/api/delete`, {
      method: 'POST', 
      headers: { 'Content-Type': 'application/json', ...financeHeaders() },
      body: JSON.stringify({ id: item.id, user_id: userId.value }) 
    })
    const data = await res.json()
    if (data.status === 'success') { 
      showToast("✅ ลบรายการเรียบร้อย") 
      fetchMonthData() 
    } else {
      putBack()
      showToast('❌ ' + data.message, true)
    }
  } catch (e) { 
    putBack()
    showToast('❌ ขาดการเชื่อมต่อ', true) 
  } finally { pendingWrites.value-- }
}

// แก้ชื่อคนยืม: เปลี่ยนชื่อในทุกรายการของคนนี้ (ถ้าชื่อใหม่มีอยู่แล้วจะรวมเป็นคนเดียวกัน)
const renamingDebtor = ref(false)
const renameDraft = ref('')
const renameInput = ref(null)
const knownDebtorNames = computed(() => new Set([...debtorPeople.value, ...debtorsList.value.map(d => d.name)]))
const renameMerges = computed(() => {
  const name = renameDraft.value.trim()
  return !!name && name !== debtorDetailName.value && knownDebtorNames.value.has(name)
})
watch(debtorDetailName, () => { renamingDebtor.value = false })
const startRenameDebtor = () => {
  renameDraft.value = debtorDetailName.value
  renamingDebtor.value = true
  nextTick(() => renameInput.value?.select())
}
const postDebtorPeople = async (path, body) => {
  const res = await fetch(`${API_BASE_URL}/api/debtor-people/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...financeHeaders() },
    body: JSON.stringify({ user_id: userId.value, ...body })
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || data.status !== 'success') throw new Error(data.message || 'บันทึกไม่สำเร็จ')
  return data
}
const renameDebtor = async () => {
  const oldName = debtorDetailName.value
  const newName = renameDraft.value.trim()
  if (!newName || pendingWrites.value > 0) return
  if (newName === oldName) { renamingDebtor.value = false; return }
  if (renameMerges.value && !window.confirm(`มีชื่อ "${newName}" อยู่แล้ว\nรวม "${oldName}" เข้ากับ "${newName}" เป็นคนเดียวกันไหม?`)) return
  pendingWrites.value++
  try {
    await postDebtorPeople('rename', { old_name: oldName, new_name: newName })
    showToast('✏️ แก้ชื่อเรียบร้อย')
    renamingDebtor.value = false
    debtorDetailName.value = newName
    fetchMonthData()
  } catch (e) {
    showToast('❌ ' + (e.message || 'ขาดการเชื่อมต่อ'), true)
  } finally { pendingWrites.value-- }
}
const isDebtorHidden = computed(() => hiddenDebtorSet.value.has(debtorDetailName.value))
const toggleHideDebtor = async () => {
  const name = debtorDetailName.value
  const hide = !isDebtorHidden.value
  if (!name || pendingWrites.value > 0) return
  const owed = debtorDetail.value?.remaining || 0
  if (hide && !window.confirm(owed > 0
    ? `${name} ยังค้างอยู่ ${owed.toLocaleString('th-TH')} บาท
ซ่อนแล้วยอดนี้ยังนับในยอดค้างรวม ถ้าไม่เอาคืนแล้วควรกดตัดหนี้ก่อน
ซ่อนชื่อนี้เลยไหม?`
    : `ซ่อน "${name}" จากหน้าคนยืม?
รายการเดิมยังอยู่ครบ เลิกซ่อนได้ทีหลัง`)) return
  pendingWrites.value++
  try {
    await postDebtorPeople('hide', { name, hidden: hide })
    hiddenDebtors.value = hide ? [...hiddenDebtors.value, name] : hiddenDebtors.value.filter(n => n !== name)
    showToast(hide ? '🙈 ซ่อนชื่อแล้ว' : '👁️ แสดงชื่อแล้ว')
    if (hide) debtorDetailName.value = ''
    fetchMonthData()
  } catch (e) {
    showToast('❌ ' + (e.message || 'ขาดการเชื่อมต่อ'), true)
  } finally { pendingWrites.value-- }
}
const removeDebtorPerson = async () => {
  const name = debtorDetailName.value
  if (!name || pendingWrites.value > 0 || !window.confirm(`ลบชื่อ "${name}" ออกจากรายการคนยืม?`)) return
  pendingWrites.value++
  try {
    await postDebtorPeople('remove', { name })
    showToast('🗑️ ลบชื่อเรียบร้อย')
    debtorDetailName.value = ''
    fetchMonthData()
  } catch (e) {
    showToast('❌ ' + (e.message || 'ขาดการเชื่อมต่อ'), true)
  } finally { pendingWrites.value-- }
}

// ตัดหนี้ (ไม่เอาคืนแล้ว): ล้างยอดค้างของรายการยืมที่เลือก โดยไม่มีเงินเข้าบัญชี
const writeOffDebt = async (loans) => {
  const parts = loans.filter(l => l.remaining > 0).map(l => ({ id: l.id, amount: l.remaining }))
  const total = Math.round(parts.reduce((sum, p) => sum + p.amount * 100, 0)) / 100
  if (!parts.length || pendingWrites.value > 0) return
  if (!window.confirm(`ตัดหนี้ของ ${debtorDetailName.value} ${total.toLocaleString('th-TH')} บาท?\nยอดค้างจะหายไป โดยไม่มีเงินเข้าบัญชี (ยกเลิกทีหลังได้)`)) return
  pendingWrites.value++
  try {
    const res = await fetch(`${API_BASE_URL}/api/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...financeHeaders() },
      body: JSON.stringify({ user_id: userId.value, type: 'writeoff', category: debtorDetailName.value, amount: total, repays: parts })
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || data.status !== 'success') throw new Error(data.message || 'ตัดหนี้ไม่สำเร็จ')
    showToast('✂️ ตัดหนี้เรียบร้อย')
    fetchMonthData()
  } catch (e) {
    showToast('❌ ' + (e.message || 'ขาดการเชื่อมต่อ'), true)
  } finally { pendingWrites.value-- }
}
const undoWriteOff = (entry) => {
  if (window.confirm(`ยกเลิกการตัดหนี้ ${entry.amount.toLocaleString('th-TH')} บาท? ยอดนี้จะกลับมาค้างอีกครั้ง`)) deleteRecord(entry)
}

const saveState = ref('idle') // idle → saving → done
const saveStage = ref('')
const formOrigin = ref({ x: 0, y: 0 })
const openForm = (type) => {
  if (pendingWrites.value > 0) return
  formOrigin.value = tapPoint()
  formType.value = type
  formAmount.value = ''; formNote.value = ''; formDebtorName.value = ''; formAccount.value = ''
  clearReceipt()
  formCategory.value = ''; formSourceAcc.value = ''; formDestAcc.value = ''
  formTransferFee.value = ''
  formBillStatus.value = 'ยังไม่จ่าย'
  formDueDate.value = ''
  editingBillId.value = null
  newItem.value = null
  isFormOpen.value = true
  // เปิดฟอร์มแล้วให้แป้นตัวเลขขึ้นมาที่ช่องจำนวนเงินทันที
  nextTick(() => amountField.value?.focus())
}

// แตะ "➕ เพิ่ม..." → ไม่เลือกค่านั้นจริง แต่เปิดช่องพิมพ์ชื่อใหม่แทน
const newItemTargets = { formCategory, formAccount, formSourceAcc, formDestAcc }
Object.entries(newItemTargets).forEach(([target, field]) => {
  watch(field, (value, previous) => {
    if (value !== NEW_ITEM) return
    field.value = previous === NEW_ITEM ? '' : previous
    newItemName.value = ''
    newItem.value = { kind: target === 'formCategory' ? formType.value : 'account', target }
    nextTick(() => newItemField.value?.focus())
  })
})

const saveNewItem = async () => {
  const name = newItemName.value.trim()
  if (!name || !newItem.value || savingNewItem.value) return
  const { kind, target } = newItem.value
  savingNewItem.value = true
  pendingWrites.value++
  try {
    const res = await fetch(`${API_BASE_URL}/api/custom-categories`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...financeHeaders() },
      body: JSON.stringify({ kind, name, user_id: userId.value })
    })
    const data = await res.json()
    if (!res.ok || data.status !== 'success') throw new Error(data.message || 'บันทึกไม่สำเร็จ')
    const list = customCategories.value[kind]
    if (!list.some(c => c.name.toLowerCase() === data.name.toLowerCase())) list.push({ id: data.id, name: data.name })
    newItemTargets[target].value = data.name
    newItem.value = null
    showToast('✅ เพิ่มแล้ว')
  } catch (e) {
    showToast('❌ ' + e.message, true)
  } finally {
    pendingWrites.value--
    savingNewItem.value = false
  }
}

const deleteCustomItem = async (item) => {
  if (pendingWrites.value > 0 || !window.confirm(`ลบ "${item.name}" ออกจากตัวเลือก?\nรายการที่จดไว้แล้วจะยังอยู่ครบ`)) return
  pendingWrites.value++
  try {
    const res = await fetch(`${API_BASE_URL}/api/delete`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...financeHeaders() },
      body: JSON.stringify({ id: item.id, user_id: userId.value })
    })
    const data = await res.json()
    if (data.status !== 'success') throw new Error(data.message || 'ลบไม่สำเร็จ')
    await fetchMonthData()
    showToast('🗑️ ลบแล้ว')
  } catch (e) {
    showToast('❌ ' + e.message, true)
  } finally {
    pendingWrites.value--
  }
}

const addDebtorPerson = async () => {
  const name = newDebtorPerson.value.trim()
  if (!name || savingDebtorPerson.value) return
  savingDebtorPerson.value = true
  pendingWrites.value++
  try {
    const res = await fetch(`${API_BASE_URL}/api/debtor-people`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...financeHeaders() },
      body: JSON.stringify({ name, user_id: userId.value })
    })
    const data = await res.json()
    if (!res.ok || data.status !== 'success') throw new Error(data.message || 'บันทึกไม่สำเร็จ')
    newDebtorPerson.value = ''
    await fetchMonthData()
    showToast('✅ เพิ่มรายชื่อแล้ว')
  } catch (e) {
    showToast('❌ ' + e.message, true)
  } finally {
    pendingWrites.value--
    savingDebtorPerson.value = false
  }
}

const editDueDate = (b) => { dueEditId.value = b.id; dueDraft.value = b.due_date || '' }
const saveDueDate = async (b) => {
  if (pendingWrites.value > 0) return
  const due_date = dueDraft.value || null
  pendingWrites.value++
  try {
    const res = await fetch(`${API_BASE_URL}/api/update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...financeHeaders() },
      body: JSON.stringify({ id: b.id, user_id: userId.value, due_date })
    })
    const data = await res.json()
    if (data.status !== 'success') return showToast('❌ ' + data.message, true)
    dueEditId.value = null
    const bill = records.value.find(r => r.id === b.id)
    if (bill) bill.due_date = due_date
    showToast(due_date ? '✅ ตั้งวันที่ต้องจ่ายแล้ว' : '✅ ลบวันที่ต้องจ่ายแล้ว')
    fetchMonthData()
  } catch (e) { showToast('❌ ขาดการเชื่อมต่อ', true) }
  finally { pendingWrites.value-- }
}

const payUnpaidBill = (b) => {
  openForm('bill')
  editingBillId.value = b.id
  formAmount.value = b.amount
  formCategory.value = b.category
  formNote.value = b.note === '-' ? '' : b.note
  formBillStatus.value = 'จ่ายแล้ว'
}

const saveRecord = async () => {
  if (pendingWrites.value > 0) return
  if (!formAmount.value) return alert("⚠️ กรุณาใส่จำนวนเงินด้วยครับ!")
  if (formType.value === 'expense' && selectedReceipt.value && !lineDisplayName.value && !isAdminMode.value) return alert("⚠️ กรุณาเข้าสู่ระบบก่อนแนบรูปหลักฐาน")
  
  let payload = { 
    type: formType.value === 'bill' ? 'รายจ่ายต้องชำระต่อเดือน' : formType.value, 
    amount: formAmount.value, 
    note: formNote.value || '-',
    user_id: userId.value 
  }

  if (formType.value === 'transfer') {
    if(!formSourceAcc.value || !formDestAcc.value) return alert("⚠️ กรุณาเลือกบัญชีต้นทางและปลายทางให้ครบ!")
    if(formSourceAcc.value === formDestAcc.value) return alert("⚠️ บัญชีต้นทางและปลายทางต้องไม่เหมือนกัน!")
    const fee = Number(formTransferFee.value || 0)
    if (!Number.isFinite(fee) || fee < 0 || !/^\d+(?:\.\d{1,2})?$/.test(String(formTransferFee.value || '0'))) return alert("⚠️ ค่าธรรมเนียมต้องเป็นจำนวนเงินตั้งแต่ 0 บาท และมีทศนิยมไม่เกิน 2 ตำแหน่ง")
    payload.sourceAccount = formSourceAcc.value; payload.destinationAccount = formDestAcc.value
    payload.fee = fee
  } else if (formType.value === 'debtor') {
    if(!formDebtorName.value.trim()) {
      return alert("⚠️ กรุณาเลือกคนยืมก่อน หากยังไม่มีชื่อให้เพิ่มในหน้าคนยืมครับ!")
    }
    if(!formAccount.value) return alert("⚠️ กรุณาเลือกบัญชีด้วยครับ!")
    if (formDebtorAction.value === 'repay' && repayLoans.value.length) {
      if (!selectedRepayLoans.value.length) return alert("⚠️ กรุณาเลือกรายการยืมที่เพื่อนคืนเงินครับ!")
      if (Number(formAmount.value) > selectedRepayTotal.value) {
        return alert(`⚠️ ยอดคืนเกินยอดค้างของรายการที่เลือก (${selectedRepayTotal.value.toLocaleString('th-TH')} ฿)`)
      }
      payload.repays = repayAllocation.value
    }
    payload.type = formDebtorAction.value === 'lend' ? 'ให้ยืมเงิน' : 'ได้คืนจากลูกหนี้'
    payload.category = formDebtorName.value.trim()
    payload.account = formAccount.value; payload.status = "-"
  } else {
    if(!formCategory.value) return alert("⚠️ กรุณาเลือกหมวดหมู่ด้วยครับ!")
    if((formType.value !== 'bill' || formBillStatus.value === 'จ่ายแล้ว') && !formAccount.value) return alert("⚠️ กรุณาเลือกบัญชีด้วยครับ!")
    payload.category = formCategory.value
    payload.account = formAccount.value || '-'
    payload.status = formType.value === 'bill' ? formBillStatus.value : '-'
    if (payload.status === 'ยังไม่จ่าย' && formDueDate.value) payload.due_date = formDueDate.value
  }

  saveState.value = 'saving'
  saveStage.value = formType.value === 'expense' && selectedReceipt.value ? 'กำลังส่งรูปหลักฐานและบันทึก…' : 'กำลังบันทึก…'
  pendingWrites.value++
  try {
    const isPayingExistingBill = formType.value === 'bill' && editingBillId.value
    const requestPayload = isPayingExistingBill
      ? { id: editingBillId.value, user_id: userId.value, amount: payload.amount, account: payload.account, note: payload.note, status: 'จ่ายแล้ว' }
      : payload
    const withReceipt = formType.value === 'expense' && selectedReceipt.value
    const body = withReceipt ? new FormData() : JSON.stringify(requestPayload)
    if (withReceipt) {
      for (const [key, value] of Object.entries(payload)) body.append(key, String(value))
      body.append('receipt', selectedReceipt.value)
    }
    const endpoint = withReceipt ? '/api/receipts/expense' : (isPayingExistingBill ? '/api/update' : '/api/add')
    const res = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'POST',
      headers: withReceipt ? financeHeaders() : { 'Content-Type': 'application/json', ...financeHeaders() },
      body
    })
    const data = await res.json()
    if (data.status === 'success') {
      if (isPayingExistingBill) {
        const bill = records.value.find(r => r.id === editingBillId.value)
        if (bill) Object.assign(bill, { amount: Number(payload.amount), account: payload.account, note: payload.note, status: 'จ่ายแล้ว' })
      }
      const owed = parseFloat(debtorsData.value[payload.category]) || 0
      const settled = payload.type === 'ได้คืนจากลูกหนี้' && owed > 0 && Number(payload.amount) >= owed - 0.005
      const lastBill = isPayingExistingBill && billsData.value.unpaid.length === 0
      // ให้เห็นเครื่องหมายถูกแวบหนึ่งก่อนปิด (ข้อมูลใหม่เริ่มดึงไปพร้อมกัน)
      saveState.value = 'done'
      saveStage.value = isPayingExistingBill ? 'ชำระบิลเรียบร้อย' : 'บันทึกสำเร็จ'
      fetchMonthData()
      if (isFormOpen.value) await new Promise(resolve => setTimeout(resolve, 420))
      else showToast('✅ ' + saveStage.value)
      isFormOpen.value = false
      clearReceipt()
      if (lastBill) celebrate('จ่ายบิลครบทุกใบของเดือนนี้แล้ว')
      else if (settled) celebrate(`${payload.category} คืนเงินครบแล้ว`)
    }
    else showToast('❌ ' + data.message, true)
  } catch (e) { showToast('❌ ขาดการเชื่อมต่อ', true) }
  finally { pendingWrites.value--; saveState.value = 'idle' }
}

// Automatic updates: keep drafts and requests intact until the app is idle.
let updateMonitor
let updateInterval
const isEditingInput = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
const checkForUpdate = () => { if (document.visibilityState === 'visible') void updateMonitor?.check() }
const reconsiderUpdate = () => updateMonitor?.reconsider()
watch([isFormOpen, showPinModal, pendingWrites, isLoading, financeBusy, simulatedIncomeInput, simulatedIncome, dueEditId], reconsiderUpdate, { flush: 'sync' })
onMounted(() => {
  if (!import.meta.env.PROD) return
  const origin = __UPDATE_ORIGIN__ || window.location.origin
  updateMonitor = createUpdateMonitor({
    currentVersion: __APP_VERSION__,
    versionUrl: new URL('/version.json', origin).href,
    canReload: () => document.visibilityState === 'visible' && !isFormOpen.value && dueEditId.value === null && !financeBusy.value && !showPinModal.value && !isLoading.value && pendingWrites.value === 0 && !isEditingInput() && !simulatedIncomeInput.value && !simulatedIncome.value,
    onState: (state) => { updateState.value = state },
    fetchVersion: async (url) => {
      const controller = new AbortController()
      const timeout = window.setTimeout(() => controller.abort(), 10000)
      try {
        const response = await fetch(url, { cache: 'no-store', signal: controller.signal })
        if (!response.ok) throw new Error('Version unavailable')
        return await response.json()
      } finally { window.clearTimeout(timeout) }
    },
    readAttempt: () => sessionStorage.getItem('app-update-attempt'),
    writeAttempt: (version) => sessionStorage.setItem('app-update-attempt', version),
    reload: () => {
      const destination = new URL(window.location.pathname + window.location.search + window.location.hash, origin)
      if (destination.href === window.location.href) window.location.reload()
      else window.location.replace(destination.href)
    },
  })
  updateInterval = window.setInterval(checkForUpdate, 60000)
  document.addEventListener('visibilitychange', handleUpdateVisibility)
  window.addEventListener('focus', checkForUpdate)
  window.addEventListener('online', checkForUpdate)
  document.addEventListener('focusin', reconsiderUpdate)
  checkForUpdate()
})
onMounted(() => { window.addEventListener('keydown', onPinKeydown); document.addEventListener('click', trackTap, true) })
onUnmounted(() => { window.removeEventListener('keydown', onPinKeydown); document.removeEventListener('click', trackTap, true) })
function handleUpdateVisibility() { reconsiderUpdate(); checkForUpdate() }
onUnmounted(() => {
  updateMonitor?.dispose()
  window.clearInterval(updateInterval)
  document.removeEventListener('visibilitychange', handleUpdateVisibility)
  window.removeEventListener('focus', checkForUpdate)
  window.removeEventListener('online', checkForUpdate)
  document.removeEventListener('focusin', reconsiderUpdate)
})

// มาจากปุ่มใน rich menu: เปิดหน้าที่เลือกเลย แล้วลบออกจากลิงก์ รีเฟรชจะได้ไม่เปิดซ้ำ
const openLinkTarget = () => {
  const target = linkTarget(window.location.search)
  if (!target) return
  window.history.replaceState(window.history.state, '', window.location.pathname)
  if (navTabs.some(tab => tab.key === target)) currentTab.value = target
  else if (target === 'summary') isSummaryOpen.value = true
  else openForm(target)
}

// Lifecycle Hooks
onMounted(async () => {
  // เปิดนอกแอป LINE ไม่ต้องรอ LINE: เข้าด้วยเครื่องที่จำไว้ หรือขึ้นช่องใส่ PIN ทันที
  if (!liff.isInClient()) {
    if (resumeAdmin()) {
      openLinkTarget()
      return
    }
    isLocked.value = true
    showPinModal.value = true
    isLoading.value = false
    return
  }
  try {
    await liff.init({ liffId: LIFF_ID })
    if (!liff.isLoggedIn()) {
      liff.login()
      return
    }
    const profile = await liff.getProfile()
    userId.value = profile.userId
    lineDisplayName.value = profile.displayName || 'บัญชี LINE'
    fetchMonthData()
    openLinkTarget()
  } catch (error) {
    console.error('LIFF Init Error:', error)
    isLocked.value = true
    showPinModal.value = true
    isLoading.value = false
  }
})
</script>

<style>
.app-scroll { overscroll-behavior-y: contain; }
@keyframes pin-shake { 0%, 100% { transform: translateX(0) } 20%, 60% { transform: translateX(-8px) } 40%, 80% { transform: translateX(8px) } }
.pin-shake { animation: pin-shake .4s ease-in-out; }
.toast-enter-active, .toast-leave-active {
  transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
}
.toast-enter-from, .toast-leave-to {
  opacity: 0; transform: translate(-50%, -20px) scale(0.8);
}

.hide-scrollbar::-webkit-scrollbar { display: none; }
.hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
</style>
