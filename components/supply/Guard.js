'use client';
import { Component } from 'react';

/** 出荷状況の部分で思わぬエラーが出ても、ページ全体を止めずにその部分だけ隠す */
export default class Guard extends Component {
  state = { bad: false };
  static getDerivedStateFromError() {
    return { bad: true };
  }
  render() {
    return this.state.bad ? null : this.props.children;
  }
}
