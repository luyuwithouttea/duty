// 数据存储
let employees = [];
let roles = [];
let constraints = {
    leaves: [], // 请假约束
    conflicts: [] // 冲突约束
};
let currentSchedule = null;
let scheduleHistory = []; // 排班历史记录

// 获取本地日期字符串（避免时区问题）
function getLocalDateString(date) {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// 初始化
document.addEventListener('DOMContentLoaded', function() {
    loadData();
    updateUI();
    updateConstraintsDisplay(); // 确保约束条件正确显示
    updateDashboardSchedule();
    
    // 设置默认开始日期为今天
    const today = getLocalDateString(new Date());
    document.getElementById('schedule-start-date').value = today;
    
    // 添加导航事件监听
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const tabName = this.getAttribute('data-tab');
            switchTab(tabName);
        });
    });
});

// 切换标签页
function switchTab(tabName) {
    // 隐藏所有标签页
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });
    
    // 移除所有导航按钮的激活状态
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // 显示目标标签页
    document.getElementById(tabName).classList.add('active');
    
    // 激活对应的导航按钮
    document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');
    
    // 更新相关UI
    if (tabName === 'employees' || tabName === 'constraints') {
        updateEmployeeSelects();
    }
    if (tabName === 'employees') {
        ensureDefaultRole();
    }
}

// 确保有默认角色
function ensureDefaultRole() {
    if (roles.length === 0) {
        const defaultRole = {
            id: Date.now(),
            name: '值班员',
            color: 'blue',
            dailyCount: 1
        };
        roles.push(defaultRole);
        updateRoleDisplay();
        updateRoleSelect();
        saveData();
    }
}

// 添加角色
function addRole() {
    const nameElement = document.getElementById('role-name');
    const colorElement = document.getElementById('role-color');
    const dailyCountElement = document.getElementById('role-daily-count');
    
    if (!nameElement || !colorElement || !dailyCountElement) {
        alert('页面元素加载异常，请刷新页面重试');
        return;
    }
    
    const name = nameElement.value.trim();
    const color = colorElement.value;
    const dailyCount = parseInt(dailyCountElement.value) || 1;
    
    if (!name) {
        alert('请输入角色名称');
        return;
    }
    
    if (roles.find(role => role.name === name)) {
        alert('角色名称已存在');
        return;
    }
    
    const role = {
        id: Date.now(),
        name: name,
        color: color,
        dailyCount: dailyCount
    };
    
    roles.push(role);
    
    // 清空输入框
    document.getElementById('role-name').value = '';
    document.getElementById('role-daily-count').value = '1';
    
    updateRoleDisplay();
    updateRoleSelect();
    updateEmployeeSelects();
    saveData();
}

// 删除角色
function deleteRole(roleId) {
    if (confirm('确定要删除这个角色吗？删除后该角色下的所有员工也会被删除。')) {
        roles = roles.filter(role => role.id !== roleId);
        employees = employees.filter(emp => emp.roleId !== roleId);
        updateRoleDisplay();
        updateEmployeeDisplay();
        updateRoleSelect();
        saveData();
    }
}

// 批量添加员工
function addEmployees() {
    const namesElement = document.getElementById('employee-names');
    const roleElement = document.getElementById('employee-role');
    
    if (!namesElement || !roleElement) {
        alert('页面元素加载异常，请刷新页面重试');
        return;
    }
    
    const names = namesElement.value.trim();
    const roleId = parseInt(roleElement.value);
    
    if (!names) {
        alert('请输入员工姓名');
        return;
    }
    
    if (!roleId) {
        alert('请选择角色');
        return;
    }
    
    if (roles.length > 0) {
        // 角色存在，继续处理
    } else {
        alert('请先添加角色');
        return;
    }
    
    // 支持多种分隔符：逗号、中文逗号、空格
    const nameList = names.split(/[,，\s]+/)
        .map(name => name.trim())
        .filter(name => name.length > 0);
    
    if (nameList.length === 0) {
        alert('请输入有效的员工姓名');
        return;
    }
    
    let addedCount = 0;
    let duplicateCount = 0;
    
    nameList.forEach(name => {
        if (!employees.find(emp => emp.name === name)) {
            const employee = {
                id: Date.now() + Math.floor(Math.random() * 1000), // 确保唯一性且为整数
                name: name,
                roleId: roleId
            };
            employees.push(employee);
            addedCount++;
        } else {
            duplicateCount++;
        }
    });
    
    // 清空输入框
    document.getElementById('employee-names').value = '';
    
    updateEmployeeDisplay();
    updateEmployeeSelects();
    saveData();
    
    alert(`成功添加 ${addedCount} 名员工${duplicateCount > 0 ? `，${duplicateCount} 名员工已存在` : ''}`);
}

// 删除员工
function deleteEmployee(employeeId) {
    if (confirm('确定要删除这个员工吗？')) {
        employees = employees.filter(emp => emp.id !== employeeId);
        
        // 同时删除相关的约束条件
        constraints.leaves = constraints.leaves.filter(leave => leave.employeeId !== employeeId);
        constraints.conflicts = constraints.conflicts.filter(conflict => 
            conflict.employeeAId !== employeeId && conflict.employeeBId !== employeeId
        );
        
        updateEmployeeDisplay();
        updateEmployeeSelects();
        updateConstraintsDisplay();
        saveData();
    }
}

// 添加请假约束
function addLeaveConstraint() {
    const employeeElement = document.getElementById('leave-employee');
    const dateElement = document.getElementById('leave-date');
    
    if (!employeeElement || !dateElement) {
        alert('页面元素加载异常，请刷新页面重试');
        return;
    }
    
    const employeeValue = employeeElement.value;
    const date = dateElement.value;
    
    if (!employeeValue || !date) {
        alert('请选择员工和日期');
        return;
    }
    
    const employeeId = parseInt(employeeValue);
    const employee = employees.find(emp => emp.id === employeeId);
    
    if (!employee) {
        alert('员工不存在');
        return;
    }
    
    // 检查是否已存在相同的请假约束
    if (constraints.leaves.find(leave => leave.employeeId === employeeId && leave.date === date)) {
        alert('该员工在此日期已有请假记录');
        return;
    }
    
    constraints.leaves.push({
        id: Date.now(),
        employeeId: employeeId,
        employeeName: employee.name,
        date: date
    });
    
    // 清空输入框
    document.getElementById('leave-date').value = '';
    
    updateConstraintsDisplay();
    saveData();
}

// 添加冲突约束
function addConflictConstraint() {
    const employeeAElement = document.getElementById('conflict-employee-a');
    const employeeBElement = document.getElementById('conflict-employee-b');
    
    if (!employeeAElement || !employeeBElement) {
        alert('页面元素加载异常，请刷新页面重试');
        return;
    }
    
    const employeeAValue = employeeAElement.value;
    const employeeBValue = employeeBElement.value;
    
    if (!employeeAValue || !employeeBValue) {
        alert('请选择两个员工');
        return;
    }
    
    const employeeAId = parseInt(employeeAValue);
    const employeeBId = parseInt(employeeBValue);
    
    if (employeeAId === employeeBId) {
        alert('不能选择相同的员工');
        return;
    }
    
    const employeeA = employees.find(emp => emp.id === employeeAId);
    const employeeB = employees.find(emp => emp.id === employeeBId);
    
    if (!employeeA || !employeeB) {
        alert('员工不存在');
        return;
    }
    
    // 检查是否已存在相同的冲突约束
    if (constraints.conflicts.find(conflict => 
        (conflict.employeeAId === employeeAId && conflict.employeeBId === employeeBId) ||
        (conflict.employeeAId === employeeBId && conflict.employeeBId === employeeAId)
    )) {
        alert('这两个员工之间已存在冲突约束');
        return;
    }
    
    constraints.conflicts.push({
        id: Date.now(),
        employeeAId: employeeAId,
        employeeBId: employeeBId,
        employeeAName: employeeA.name,
        employeeBName: employeeB.name
    });
    
    updateConstraintsDisplay();
    saveData();
}

// 删除约束
function deleteConstraint(type, constraintId) {
    if (confirm('确定要删除这个约束吗？')) {
        if (type === 'leave') {
            constraints.leaves = constraints.leaves.filter(leave => leave.id !== constraintId);
        } else if (type === 'conflict') {
            constraints.conflicts = constraints.conflicts.filter(conflict => conflict.id !== constraintId);
        }
        updateConstraintsDisplay();
        saveData();
    }
}

// 生成排班
function generateSchedule() {
    const startDateElement = document.getElementById('schedule-start-date');
    const typeElement = document.getElementById('schedule-type');
    const operatorElement = document.getElementById('operator-name');
    
    if (!startDateElement || !typeElement || !operatorElement) {
        alert('页面元素加载异常，请刷新页面重试');
        return;
    }
    
    const startDate = new Date(startDateElement.value);
    const type = typeElement.value;
    const operator = operatorElement.value.trim();
    
    if (!startDate || isNaN(startDate.getTime())) {
        alert('请选择有效的开始日期');
        return;
    }
    
    if (roles.length === 0) {
        alert('请先添加角色');
        return;
    }
    
    if (employees.length === 0) {
        alert('请先添加员工');
        return;
    }
    
    // 检查操作人姓名
    if (!operator || operator.trim() === '') {
        alert('请输入操作人姓名');
        return;
    }
    
    const days = type === 'monthly' ? new Date(startDate.getFullYear(), startDate.getMonth() + 1, 0).getDate() : 7;
    const scheduleNameElement = document.getElementById('schedule-name');
    const scheduleName = (scheduleNameElement ? scheduleNameElement.value.trim() : '') || 
        `${type === 'monthly' ? '月' : '周'}排班_${startDate.getFullYear()}${(startDate.getMonth() + 1).toString().padStart(2, '0')}${startDate.getDate().toString().padStart(2, '0')}`;
    
    const schedule = [];
    const workDaysStats = {}; // 统计每个员工的工作天数
    
    // 初始化工作天数统计
    employees.forEach(emp => {
        workDaysStats[emp.name] = 0;
    });
    
    // 检查是否有约束条件
    const hasConstraints = (constraints.leaves && constraints.leaves.length > 0) || 
                          (constraints.conflicts && constraints.conflicts.length > 0);
    
    console.log('排班开始 - 约束条件检查:');
    console.log('请假约束数量:', constraints.leaves ? constraints.leaves.length : 0);
    console.log('冲突约束数量:', constraints.conflicts ? constraints.conflicts.length : 0);
    if (constraints.conflicts && constraints.conflicts.length > 0) {
        console.log('冲突约束详情:', constraints.conflicts);
    }
    
    if (!hasConstraints) {
        // 如果没有约束条件，显示提示
        console.log('当前没有设置约束条件，将进行常规排班');
    }
    
    // 为每个员工初始化工作天数统计
    employees.forEach(emp => {
        workDaysStats[emp.name] = 0;
    });
    
    // 生成每一天的排班
    for (let i = 0; i < days; i++) {
        const currentDate = new Date(startDate);
        currentDate.setDate(startDate.getDate() + i);
        
        const dateStr = getLocalDateString(currentDate);
        
        // 创建当天排班
        const daySchedule = {
            date: dateStr,
            dayOfWeek: ['日', '一', '二', '三', '四', '五', '六'][currentDate.getDay()],
            assignments: []
        };
        
        // 获取当天可用的员工（排除请假的员工）
        const allAvailableEmployees = employees.filter(emp => {
            const isOnLeave = constraints.leaves.find(leave => {
                const empIdMatch = leave.employeeId === emp.id;
                const dateMatch = leave.date === dateStr;
                if (empIdMatch && dateMatch) {
                    console.log(`员工 ${emp.name} 在 ${dateStr} 请假`);
                    return true;
                }
                return false;
            });
            return !isOnLeave;
        });
        
        // 当天已选择的员工（用于冲突检测）
        let selectedEmployees = [];
        
        // 为每个角色分配员工
        roles.forEach(role => {
            // 获取该角色的可用员工
            const availableRoleEmployees = allAvailableEmployees.filter(emp => emp.roleId === role.id);
            
            let roleSelectedEmployees = [];
            const actualDailyCount = Math.min(role.dailyCount, availableRoleEmployees.length);
            
            if (availableRoleEmployees.length === 0) {
                // 如果该角色没有可用员工，尝试从其他角色借调
                const otherAvailableEmployees = allAvailableEmployees.filter(emp => emp.roleId !== role.id);
                
                if (otherAvailableEmployees.length > 0) {
                    // 按工作天数排序，优先选择工作天数少的员工
                    const sortedEmployees = otherAvailableEmployees.sort((a, b) => 
                        workDaysStats[a.name] - workDaysStats[b.name]
                    );
                    
                    daySchedule.assignments.push({
                        role: role.name,
                        roleColor: role.color,
                        employees: [sortedEmployees[0].name + '(借调)']
                    });
                    workDaysStats[sortedEmployees[0].name]++;
                } else {
                    daySchedule.assignments.push({
                        role: role.name,
                        roleColor: role.color,
                        employees: ['无可用员工']
                    });
                }
                return;
            }
            
            // 按工作天数排序，优先选择工作天数少的员工
            const sortedEmployees = availableRoleEmployees.sort((a, b) => 
                workDaysStats[a.name] - workDaysStats[b.name]
            );
            
            // 选择员工，考虑冲突约束
            for (let j = 0; j < actualDailyCount; j++) {
                for (const candidate of sortedEmployees) {
                    // 检查是否已被选中（在当前角色或其他角色中）
                    if (selectedEmployees.includes(candidate) || roleSelectedEmployees.includes(candidate)) continue;
                    
                    // 检查冲突约束（与当天所有已选择的员工）
                    let hasConflict = false;
                    for (const selected of selectedEmployees) {
                        const conflictFound = constraints.conflicts.find(conflict => 
                            (conflict.employeeAId === candidate.id && conflict.employeeBId === selected.id) ||
                            (conflict.employeeAId === selected.id && conflict.employeeBId === candidate.id)
                        );
                        if (conflictFound) {
                            console.log(`冲突检测: ${candidate.name}(${candidate.id}) 与 ${selected.name}(${selected.id}) 存在冲突约束`);
                            hasConflict = true;
                            break;
                        }
                    }
                    
                    if (!hasConflict) {
                        roleSelectedEmployees.push(candidate);
                        break;
                    }
                }
            }
            
            // 如果因为冲突约束导致选择的员工不足，尝试补充
            if (roleSelectedEmployees.length < actualDailyCount) {
                for (const candidate of sortedEmployees) {
                    if (roleSelectedEmployees.length >= actualDailyCount) break;
                    if (!selectedEmployees.includes(candidate) && !roleSelectedEmployees.includes(candidate)) {
                        // 检查与已选员工的冲突
                        let hasConflict = false;
                        for (const selected of selectedEmployees) {
                            const conflictFound = constraints.conflicts.find(conflict => 
                                (conflict.employeeAId === candidate.id && conflict.employeeBId === selected.id) ||
                                (conflict.employeeAId === selected.id && conflict.employeeBId === candidate.id)
                            );
                            if (conflictFound) {
                                console.log(`补充检测: ${candidate.name}(${candidate.id}) 与 ${selected.name}(${selected.id}) 存在冲突约束`);
                                hasConflict = true;
                                break;
                            }
                        }
                        
                        if (!hasConflict) {
                            roleSelectedEmployees.push(candidate);
                        }
                    }
                }
            }
            
            // 如果仍然人数不足，显示警告但继续
            if (roleSelectedEmployees.length < role.dailyCount) {
                console.warn(`${dateStr} ${role.name}角色人数不足，需要${role.dailyCount}人，实际${roleSelectedEmployees.length}人`);
            }
            
            daySchedule.assignments.push({
                role: role.name,
                roleColor: role.color,
                employees: roleSelectedEmployees.map(emp => emp.name)
            });
            
            // 更新工作天数统计
            roleSelectedEmployees.forEach(emp => {
                workDaysStats[emp.name]++;
            });
            
            // 将当前角色选择的员工添加到全天已选择员工列表中
            selectedEmployees.push(...roleSelectedEmployees);
        });
        
        schedule.push(daySchedule);
    }
    
    // 保存排班结果
    const scheduleRecord = {
        id: Date.now(),
        name: scheduleName,
        type: type,
        startDate: getLocalDateString(startDate),
        schedule: schedule,
        workDaysStats: workDaysStats,
        operator: operator,
        timestamp: new Date().toISOString()
    };
    
    currentSchedule = scheduleRecord;
    scheduleHistory.unshift(scheduleRecord);
    
    // 限制历史记录数量
    if (scheduleHistory.length > 50) {
        scheduleHistory = scheduleHistory.slice(0, 50);
    }
    
    displaySchedule();
    saveData();
    
    // 更新首页排班显示
    updateDashboardSchedule();
    
    // 切换到结果标签页
    switchTab('schedule');
}

// 更新首页排班显示
function updateDashboardSchedule() {
    const container = document.getElementById('current-schedule');
    
    if (!currentSchedule) {
        container.innerHTML = '<p>暂无排班数据，请先添加员工和角色，然后生成排班表。</p>';
        return;
    }
    
    let html = `
        <div class="schedule-summary">
            <h4>${currentSchedule.name}</h4>
            <p><strong>操作人：</strong>${currentSchedule.operator} | <strong>创建时间：</strong>${new Date(currentSchedule.timestamp).toLocaleString('zh-CN')}</p>
            <p><strong>排班类型：</strong>${currentSchedule.type === 'monthly' ? '月排班' : '周排班'} | <strong>开始日期：</strong>${currentSchedule.startDate}</p>
            <div class="schedule-actions">
                <button onclick="switchTab('schedule')" class="action-btn blue">查看详情</button>
                <button onclick="captureSchedule()" class="action-btn green">截图保存</button>
                <button onclick="exportToExcel()" class="action-btn cyan">导出Excel</button>
            </div>
        </div>
    `;
    
    container.innerHTML = html;
}

// 显示排班结果
function displaySchedule() {
    const container = document.getElementById('schedule-result');
    
    if (!currentSchedule) {
        container.innerHTML = '<p>暂无排班数据</p>';
        return;
    }
    
    // 添加排班完成提示和操作按钮
    let html = `
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; border-radius: 10px; margin-bottom: 20px; text-align: center;">
            <h3 style="margin: 0 0 10px 0; font-size: 24px;">🎉 排班完成！</h3>
            <p style="margin: 0 0 15px 0; opacity: 0.9;">排班表已生成完成，您可以截图保存或导出Excel文件</p>
            <div style="display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
                <button onclick="captureSchedule()" class="action-btn" style="background: #28a745; border: none; color: white; padding: 10px 20px; border-radius: 5px; cursor: pointer; font-size: 14px;">📸 截图保存</button>
                <button onclick="exportToExcel()" class="action-btn" style="background: #17a2b8; border: none; color: white; padding: 10px 20px; border-radius: 5px; cursor: pointer; font-size: 14px;">📊 导出Excel</button>
            </div>
        </div>
    `;
    
    html += `<div class="schedule-table" id="schedule-table">`;
    html += `<h3>${currentSchedule.name}</h3>`;
    html += `<p><strong>操作人：</strong>${currentSchedule.operator} | <strong>创建时间：</strong>${new Date(currentSchedule.timestamp).toLocaleString('zh-CN')}</p>`;
    
    if (currentSchedule.type === 'monthly') {
        html += generateCalendarView();
    } else {
        html += generateTableView();
    }
    
    // 添加工作天数统计
    html += '<div class="work-stats"><h4>工作天数统计：</h4><ul>';
    Object.entries(currentSchedule.workDaysStats).forEach(([employeeName, days]) => {
        html += `<li>${employeeName}: ${days}天</li>`;
    });
    html += '</ul></div>';
    html += '</div>';
    
    container.innerHTML = html;
}

// 生成日历视图（月排班）
function generateCalendarView() {
    const startDate = new Date(currentSchedule.startDate);
    const year = startDate.getFullYear();
    const month = startDate.getMonth();
    
    // 获取月份信息
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const firstDayOfWeek = firstDay.getDay();
    
    let html = '<div class="calendar-view">';
    html += `<div class="calendar-header"><h3>${year}年${month + 1}月排班表</h3></div>`;
    
    // 星期标题
    html += '<div class="calendar-grid">';
    const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
    weekdays.forEach(day => {
        html += `<div class="calendar-weekday">${day}</div>`;
    });
    
    // 空白日期（月初）
    for (let i = 0; i < firstDayOfWeek; i++) {
        html += '<div class="calendar-day empty"></div>';
    }
    
    // 日期和排班
    for (let day = 1; day <= lastDay.getDate(); day++) {
        const currentDate = new Date(year, month, day);
        const dateStr = getLocalDateString(currentDate);
        
        html += '<div class="calendar-day">';
        html += `<div class="day-number">${day}</div>`;
        
        // 查找当天的排班
        const daySchedule = currentSchedule.schedule.find(s => s.date === dateStr);
        
        if (daySchedule) {
            html += '<div class="day-assignments">';
            daySchedule.assignments.forEach(assignment => {
                if (assignment.employees.length > 0 && assignment.employees[0] !== '无可用员工') {
                    html += '<div class="assignment-group">';
                    // 只有多个角色时才显示角色标签
                    if (roles.length > 1) {
                        html += `<div class="role-label" style="background-color: ${getRoleColorHex(assignment.roleColor)}">${assignment.role}</div>`;
                    }
                    assignment.employees.forEach(empName => {
                        html += `<span class="employee-badge" style="background-color: ${getRoleColorHex(assignment.roleColor)}">${empName}</span>`;
                    });
                    html += '</div>';
                }
            });
            html += '</div>';
        }
        
        html += '</div>';
    }
    
    html += '</div></div>';
    return html;
}

// 生成表格视图（周排班）
function generateTableView() {
    let html = '<table>';
    html += '<thead><tr><th>日期</th><th>星期</th>';
    
    if (roles.length > 1) {
        roles.forEach(role => {
            html += `<th style="background-color: ${getRoleColorHex(role.color)}">${role.name}</th>`;
        });
    } else {
        html += '<th>值班人员</th>';
    }
    
    html += '</tr></thead><tbody>';
    
    currentSchedule.schedule.forEach(day => {
        html += `<tr><td>${day.date}</td><td>星期${day.dayOfWeek}</td>`;
        
        if (roles.length > 1) {
            // 多角色显示
            roles.forEach(role => {
                const assignment = day.assignments.find(a => a.role === role.name);
                html += '<td>';
                if (assignment) {
                    assignment.employees.forEach(empName => {
                        html += `<span class="employee-badge" style="background-color: ${getRoleColorHex(assignment.roleColor)}">${empName}</span>`;
                    });
                }
                html += '</td>';
            });
        } else {
            // 单角色显示
            html += '<td>';
            day.assignments.forEach(assignment => {
                if (assignment.employees.length > 0) {
                    assignment.employees.forEach(empName => {
                        html += `<span class="employee-badge" style="background-color: ${getRoleColorHex(assignment.roleColor)}">${empName}</span>`;
                    });
                }
            });
            html += '</td>';
        }
        
        html += '</tr>';
    });
    
    html += '</tbody></table>';
    return html;
}

// 格式化日期
function formatDate(date) {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// 获取角色颜色的十六进制值
function getRoleColorHex(color) {
    const colors = {
        'blue': '#007bff',
        'green': '#28a745',
        'yellow': '#ffc107',
        'cyan': '#17a2b8',
        'red': '#dc3545',
        'purple': '#6f42c1'
    };
    return colors[color] || '#007bff';
}

// 更新UI
function updateUI() {
    updateDashboard();
    updateRoleDisplay();
    updateEmployeeDisplay();
    updateRoleSelect();
    updateEmployeeSelects();
    updateConstraintsDisplay();
}

// 更新仪表板
function updateDashboard() {
    document.getElementById('total-employees').textContent = employees.length;
    document.getElementById('total-roles').textContent = roles.length;
    document.getElementById('total-constraints').textContent = 
        (constraints.leaves ? constraints.leaves.length : 0) + 
        (constraints.conflicts ? constraints.conflicts.length : 0);
    document.getElementById('total-schedules').textContent = scheduleHistory.length;
}

// 更新角色显示
function updateRoleDisplay() {
    const container = document.getElementById('roles-list');
    
    if (roles.length === 0) {
        container.innerHTML = '<p class="empty-state">暂无角色，请先添加角色</p>';
        return;
    }
    
    let html = '';
    roles.forEach(role => {
        const roleEmployees = employees.filter(emp => emp.roleId === role.id);
        html += `
            <div class="role-item">
                <div class="role-header">
                    <span class="role-badge" style="background-color: ${getRoleColorHex(role.color)}">${role.name}</span>
                    <span class="role-count">每日${role.dailyCount}人 | 共${roleEmployees.length}人</span>
                    <button onclick="deleteRole(${role.id})" class="delete-btn">删除</button>
                </div>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

// 更新员工显示
function updateEmployeeDisplay() {
    const container = document.getElementById('employees-list');
    
    if (employees.length === 0) {
        container.innerHTML = '<p class="empty-state">暂无员工，请先添加员工</p>';
        return;
    }
    
    let html = '';
    employees.forEach(emp => {
        const role = roles.find(r => r.id === emp.roleId);
        html += `
            <div class="employee-item">
                <span class="employee-name">${emp.name}</span>
                <span class="employee-role" style="background-color: ${getRoleColorHex(role?.color || 'blue')}">${role?.name || '未知角色'}</span>
                <button onclick="deleteEmployee(${emp.id})" class="delete-btn">删除</button>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

// 更新角色选择器
function updateRoleSelect() {
    const select = document.getElementById('employee-role');
    select.innerHTML = '<option value="">请选择角色</option>';
    
    roles.forEach(role => {
        select.innerHTML += `<option value="${role.id}">${role.name}</option>`;
    });
}

// 更新员工选择器
function updateEmployeeSelects() {
    const selects = [
        'leave-employee',
        'conflict-employee-a',
        'conflict-employee-b'
    ];
    
    selects.forEach(selectId => {
        const select = document.getElementById(selectId);
        if (select) {
            select.innerHTML = '<option value="">请选择员工</option>';
            employees.forEach(emp => {
                select.innerHTML += `<option value="${emp.id}">${emp.name}</option>`;
            });
        }
    });
}

// 更新约束显示
function updateConstraintsDisplay() {
    const container = document.getElementById('constraints-list');
    let html = '';
    
    // 显示请假约束
    if (constraints.leaves && constraints.leaves.length > 0) {
        html += '<h4>请假约束</h4>';
        html += '<div class="constraints-section">';
        constraints.leaves.forEach(leave => {
            html += `
                <div class="constraint-item">
                    <span>${leave.employeeName} - ${leave.date}</span>
                    <button onclick="deleteConstraint('leave', ${leave.id})" class="delete-btn">删除</button>
                </div>
            `;
        });
        html += '</div>';
    }
    
    // 显示冲突约束
    if (constraints.conflicts && constraints.conflicts.length > 0) {
        html += '<h4>冲突约束</h4>';
        html += '<div class="constraints-section">';
        constraints.conflicts.forEach(conflict => {
            html += `
                <div class="constraint-item">
                    <span>${conflict.employeeAName} ↔ ${conflict.employeeBName}</span>
                    <button onclick="deleteConstraint('conflict', ${conflict.id})" class="delete-btn">删除</button>
                </div>
            `;
        });
        html += '</div>';
    }
    
    if (html === '') {
        html = '<p class="empty-state">暂无约束条件</p>';
    }
    
    container.innerHTML = html;
}

// 保存数据到本地存储
function saveData() {
    const data = {
        employees: employees,
        roles: roles,
        constraints: constraints,
        scheduleHistory: scheduleHistory,
        currentSchedule: currentSchedule
    };
    localStorage.setItem('scheduleData', JSON.stringify(data));
}

// 从本地存储加载数据
function loadData() {
    try {
        const savedData = localStorage.getItem('scheduleData');
        if (savedData) {
            const data = JSON.parse(savedData);
            employees = data.employees || [];
            roles = data.roles || [];
            constraints = data.constraints || { leaves: [], conflicts: [] };
            scheduleHistory = data.scheduleHistory || [];
            currentSchedule = data.currentSchedule || null;
            
            // 数据迁移：为旧数据重新生成ID
            regenerateEmployeeIds();
        }
    } catch (error) {
        console.error('加载数据失败:', error);
        // 如果加载失败，初始化为空数据
        employees = [];
        roles = [];
        constraints = { leaves: [], conflicts: [] };
        scheduleHistory = [];
        currentSchedule = null;
    }
    
    // 如果有当前排班，显示它
    if (currentSchedule) {
        displaySchedule();
    }
}

// 重新生成员工ID（数据迁移用）
function regenerateEmployeeIds() {
    // 检查是否需要重新生成ID
    const needsRegeneration = employees.some(emp => 
        typeof emp.id !== 'number' || 
        employees.filter(e => e.id === emp.id).length > 1
    );
    
    if (needsRegeneration) {
        const idMapping = {};
        employees.forEach((employee, index) => {
            const oldId = employee.id;
            const newId = Date.now() + index;
            employee.id = newId;
            idMapping[oldId] = newId;
        });
        
        // 更新约束中的员工ID引用
        if (!constraints) {
            constraints = { leaves: [], conflicts: [] };
        }
        
        if (!constraints.leaves) {
            constraints.leaves = [];
        }
        
        if (!constraints.conflicts) {
            constraints.conflicts = [];
        }
        
        constraints.leaves.forEach(leave => {
            if (idMapping[leave.employeeId]) {
                leave.employeeId = idMapping[leave.employeeId];
            }
        });
        
        constraints.conflicts.forEach(conflict => {
            if (idMapping[conflict.employeeAId]) {
                conflict.employeeAId = idMapping[conflict.employeeAId];
            }
            if (idMapping[conflict.employeeBId]) {
                conflict.employeeBId = idMapping[conflict.employeeBId];
            }
        });
        
        console.log('员工ID已重新生成');
        saveData();
    }
}

// 显示排班历史
function showScheduleHistory() {
    if (scheduleHistory.length === 0) {
        alert('暂无历史排班记录');
        return;
    }
    
    let html = '<div class="history-modal"><div class="history-content"><h3>历史排班记录</h3><div class="history-list">';
    
    scheduleHistory.forEach((record, index) => {
        html += `
            <div class="history-item">
                <div class="history-info">
                    <h4>${record.name}</h4>
                    <p>操作人: ${record.operator} | 创建时间: ${new Date(record.timestamp).toLocaleString('zh-CN')}</p>
                    <p>类型: ${record.type === 'monthly' ? '月排班' : '周排班'} | 开始日期: ${record.startDate}</p>
                </div>
                <div class="history-actions">
                    <button onclick="loadScheduleFromHistory(${index})" class="action-btn blue">查看</button>
                    <button onclick="deleteScheduleFromHistory(${index})" class="action-btn red">删除</button>
                </div>
            </div>
        `;
    });
    
    html += '</div><button onclick="document.querySelector(\".history-modal\").remove()" class="action-btn">关闭</button></div></div>';
    
    // 创建模态框
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML = html;
    document.body.appendChild(modal);
    
    // 点击背景关闭模态框
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
        }
    });
}

// 从历史记录加载排班
function loadScheduleFromHistory(index) {
    if (index >= 0 && index < scheduleHistory.length) {
        currentSchedule = scheduleHistory[index];
        displaySchedule();
        switchTab('schedule');
        
        // 关闭模态框
        const modal = document.querySelector('.modal-overlay');
        if (modal) {
            modal.remove();
        }
    }
}

// 删除历史排班记录
function deleteScheduleFromHistory(index) {
    if (index >= 0 && index < scheduleHistory.length) {
        const record = scheduleHistory[index];
        if (confirm(`确定要删除排班"${record.name}"吗？`)) {
            scheduleHistory.splice(index, 1);
            saveData();
            updateDashboard();
            
            // 如果删除的是当前显示的排班，清空显示
            if (currentSchedule && currentSchedule.id === record.id) {
                currentSchedule = null;
                displaySchedule();
            }
            
            // 重新显示历史记录
            if (scheduleHistory.length > 0) {
                document.querySelector('.modal-overlay').remove();
                showScheduleHistory();
            } else {
                document.querySelector('.modal-overlay').remove();
            }
        }
    }
}

// 导出Excel功能
function exportToExcel() {
    if (!currentSchedule) {
        alert('暂无排班数据可导出');
        return;
    }
    
    // 检查SheetJS库是否已加载
    if (typeof XLSX === 'undefined') {
        loadSheetJS();
        setTimeout(() => {
            if (typeof XLSX === 'undefined') {
                alert('Excel导出功能需要网络连接加载SheetJS库，请检查网络后重试');
                return;
            }
            exportToExcel();
        }, 2000);
        return;
    }
    
    // 创建工作簿
    const wb = XLSX.utils.book_new();
    
    // 准备数据
    const data = [];
    
    // 添加标题行
    data.push([currentSchedule.name || '排班表']);
    data.push([`操作人: ${currentSchedule.operator}`, `创建时间: ${new Date(currentSchedule.timestamp).toLocaleString('zh-CN')}`]);
    data.push([]); // 空行
    
    // 添加排班数据
    if (currentSchedule.type === 'monthly') {
        // 月排班 - 日历格式
        const startDate = new Date(currentSchedule.startDate);
        const year = startDate.getFullYear();
        const month = startDate.getMonth();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        
        data.push(['日期', '星期', '值班安排']);
        
        if (roles.length > 1) {
            data[data.length - 1] = ['日期', '星期', ...roles.map(role => role.name)];
        } else {
            data[data.length - 1] = ['日期', '星期', '值班人员'];
        }
        
        for (let day = 1; day <= daysInMonth; day++) {
            const currentDate = new Date(year, month, day);
            const dateStr = getLocalDateString(currentDate);
            const daySchedule = currentSchedule.schedule.find(s => s.date === dateStr);
            
            const row = [dateStr, `星期${['日', '一', '二', '三', '四', '五', '六'][currentDate.getDay()]}`];
            
            if (roles.length > 1) {
                roles.forEach(role => {
                    const assignment = daySchedule?.assignments.find(a => a.role === role.name);
                    row.push(assignment ? assignment.employees.join(', ') : '');
                });
            } else {
                const allEmployees = daySchedule?.assignments.flatMap(a => a.employees).join(', ') || '';
                row.push(allEmployees);
            }
            
            data.push(row);
        }
    } else {
        // 周排班 - 表格格式
        if (roles.length > 1) {
            data.push(['日期', '星期', ...roles.map(role => role.name)]);
        } else {
            data.push(['日期', '星期', '值班人员']);
        }
        
        currentSchedule.schedule.forEach(day => {
            const row = [day.date, `星期${day.dayOfWeek}`];
            
            if (roles.length > 1) {
                roles.forEach(role => {
                    const assignment = day.assignments.find(a => a.role === role.name);
                    row.push(assignment ? assignment.employees.join(', ') : '');
                });
            } else {
                const allEmployees = day.assignments.flatMap(a => a.employees).join(', ');
                row.push(allEmployees);
            }
            
            data.push(row);
        });
    }
    
    // 添加工作天数统计
    data.push([]);
    data.push(['工作天数统计']);
    Object.entries(currentSchedule.workDaysStats).forEach(([employeeName, days]) => {
        data.push([employeeName, `${days}天`]);
    });
    
    // 创建工作表
    const ws = XLSX.utils.aoa_to_sheet(data);
    
    // 设置列宽
    const colWidths = [];
    for (let i = 0; i < (data[3] ? data[3].length : 2); i++) {
        colWidths.push({ wch: 15 });
    }
    ws['!cols'] = colWidths;
    
    // 添加工作表到工作簿
    XLSX.utils.book_append_sheet(wb, ws, '排班表');
    
    // 生成文件名
    const fileName = `${currentSchedule.name || '排班表'}_${getLocalDateString(new Date())}.xlsx`;
    
    // 导出文件
    XLSX.writeFile(wb, fileName);
    
    alert('Excel文件导出成功！');
}

// 检查并加载SheetJS库
function loadSheetJS() {
    if (typeof XLSX === 'undefined') {
        const script = document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
        script.onload = function() {
            console.log('SheetJS库加载完成');
        };
        script.onerror = function() {
            alert('Excel导出功能需要网络连接，请检查网络后重试');
        };
        document.head.appendChild(script);
    }
}

// 加载html2canvas库
function loadHtml2Canvas() {
    if (typeof html2canvas === 'undefined') {
        const script = document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
        script.onload = function() {
            console.log('html2canvas库加载完成');
        };
        script.onerror = function() {
            console.log('html2canvas库加载失败');
        };
        document.head.appendChild(script);
    }
}

// 截图保存功能
function captureSchedule() {
    // 使用html2canvas库进行截图
    const scheduleElement = document.getElementById('schedule-table');
    
    // 如果没有html2canvas库，先尝试加载
    if (typeof html2canvas === 'undefined') {
        loadHtml2Canvas();
        setTimeout(() => {
            if (typeof html2canvas === 'undefined') {
                alert('截图功能需要网络连接加载html2canvas库。\n\n备用方案：\n1. 使用浏览器的打印功能（Ctrl+P）\n2. 使用系统截图工具\n3. 右键选择"打印"并保存为PDF');
                return;
            }
            performCapture();
        }, 2000);
        return;
    }
    
    performCapture();
}

// 执行截图
function performCapture() {
    const scheduleElement = document.getElementById('schedule-table');
    
    html2canvas(scheduleElement, {
        backgroundColor: '#ffffff',
        scale: 2,
        useCORS: true
    }).then(canvas => {
        // 创建下载链接
        const link = document.createElement('a');
        link.download = `排班表_${currentSchedule.name || '未命名'}_${getLocalDateString(new Date())}.png`;
        link.href = canvas.toDataURL();
        link.click();
    }).catch(error => {
        console.error('截图失败:', error);
        alert('截图失败，请使用浏览器的打印功能或系统截图工具。');
    });
}

// 页面加载时加载必要的库
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
        loadSheetJS();
        loadHtml2Canvas();
    });
} else {
    loadSheetJS();
    loadHtml2Canvas();
}