---
title: "波动的基本概念与平面简谐波波函数"
course: "大学物理2"
lesson_no: 3
week: "第二周"
chapter: "第十章；10.1；10.2"
slide_count: 10
generated_at: "2026-09-19T15:53:29.159Z"
objectives:
  - "区分振动与波动"
  - "理解波速、频率和波长"
  - "建立平面简谐波波函数"
---

<!-- slide: 1; type: cover -->

# 机械波与平面简谐波波函数

### 大学物理2 · 第03课

*第二周 · 第十章；10.1；10.2*

- 大学物理2 · 第3次课

- 第十章 10.1—10.2

- 波动的基本概念与波函数

<!-- speaker: 用绳上脉冲说明介质质点不随波整体迁移。 -->

---

<!-- slide: 2; type: content -->

## 学习目标与先行题

- 说明机械波形成的条件

- 关联波速、频率和波长

- 先行题：波传播时介质质点是否随波前进？

<!-- speaker: 让学生区分能量传播与物质迁移。 -->

---

<!-- slide: 3; type: content -->

## 机械波的形成

- 波源在弹性介质中产生扰动

- 连续简谐波由持续周期振动产生

- 横波振动方向垂直传播方向，纵波则平行

$$
u=\lambda f=\frac{\lambda}{T}
$$

![绳上传播的横波及质点振动方向和波传播方向示意图](assets/slide-03.png)

*区分横波中介质质点振动方向与波的传播方向。（来源：湖南大学混合教学课件，PDF第3页）*

<!-- speaker: 强调频率由波源决定，波速由介质决定。 -->

---

<!-- slide: 4; type: content -->

## 平面简谐波波函数

- 波函数给出任意位置、任意时刻的位移

- 沿 +x 传播时相位随 x 增大而减小

- 沿 −x 传播时空间项符号相反

$$
y(x,t)=A\cos\left(\omega t-kx+\varphi_0\right),\quad k=\frac{2\pi}{\lambda}
$$

<!-- speaker: 固定 x 看振动，固定 t 看波形。 -->

---

<!-- slide: 5; type: content -->

## 相位与传播时间

- x 点状态等于波源较早时刻的状态

- 传播距离 x 需要时间 x/u

- 两点相位差只由间距与波长决定

$$
y(x,t)=A\cos\left[\omega\left(t-\frac{x}{u}\right)+\varphi_0\right],\quad \Delta\varphi=-\frac{2\pi\Delta x}{\lambda}
$$

![弹簧纵波的疏密区域与质点振动方向示意图](assets/slide-05.png)

*通过疏部和密部说明纵波的形成与传播特征。（来源：湖南大学混合教学课件，PDF第4页）*

<!-- speaker: 用延迟时间解释空间相位项。 -->

---

<!-- slide: 6; type: content -->

## 建立波函数的方法

- 先由 T 或 f 求 ω

- 由 u 与 f 求 λ、k

- 依据传播方向选空间项符号，再代参考点初态

$$
\omega=2\pi f,\quad \lambda=\frac{u}{f},\quad k=\frac{\omega}{u}
$$

<!-- speaker: 最后用量纲和传播方向检验结果。 -->

---

<!-- slide: 7; type: example -->

## 例题：由波源振动写波函数

- A=2.0 cm，T=0.50 s，u=4.0 m/s

- 波沿 +x 方向传播

- x=0 处 t=0 位于正向最大位移

![平面简谐波在原点与任意点之间的相位滞后几何图](assets/slide-07.png)

*借助波形平移关系推导任意位置处的平面简谐波函数。（来源：湖南大学混合教学课件，PDF第18页）*

<!-- speaker: 先写波源方程，再加入传播延迟。 -->

---

<!-- slide: 8; type: example -->

## 例题解答

- 初态为正向最大位移，所以 φ₀=0

- λ=2.0 m，波数 k=π rad/m

$$
\omega=4\pi\ \mathrm{rad/s},\quad k=\pi\ \mathrm{rad/m};\quad y=0.020\cos(4\pi t-\pi x)\ \mathrm{m}
$$

### 参考答案
> y=0.020cos(4πt−πx) m。

<!-- speaker: 检查相位不变点满足 x=ut。 -->

---

<!-- slide: 9; type: check -->

## 易错点与随堂检测

- 易错：认为介质质点以波速运动

- 易错：混淆角频率 ω 与波数 k

- 检测：cos(ωt+kx) 表示沿哪个方向传播？

- A.+x  B.−x  C.静止  D.无法判断

### 参考答案
> B。保持相位不变可得 dx/dt=−ω/k。

<!-- speaker: 要求学生用等相位法说明方向。 -->

---

<!-- slide: 10; type: summary -->

## 小结与作业

- 机械波传播振动状态和能量

- u=λf 连接时空周期性

- 作业：写出沿 −x 传播、给定参考点初态的波函数

<!-- speaker: 作业中要求标出 ω、k 的单位。 -->
