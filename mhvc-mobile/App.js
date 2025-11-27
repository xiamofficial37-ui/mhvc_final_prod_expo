import React, { useEffect, useState, useRef } from 'react';
import { View, Text, TextInput, Button, StyleSheet, FlatList, Alert } from 'react-native';
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system';
import axios from 'axios';

const API_BASE = process.env.EXPO_PUBLIC_API_BASE || 'http://localhost:4000';

function uid(){ return Math.random().toString(36).slice(2,9); }
const todayKey = () => new Date().toISOString().slice(0,10);

export default function App(){
  const [phase, setPhase] = useState('onboarding');
  const [goal, setGoal] = useState('Drink more water');
  const [mood, setMood] = useState('encouraging');
  const [task, setTask] = useState('');
  const [sessions, setSessions] = useState([]);
  const [isRecording, setIsRecording] = useState(false);
  const recordingRef = useRef(null);

  useEffect(()=>{},[]);

  async function fetchTask(){
    try{
      const res = await axios.post(`${API_BASE}/api/llm`, { goal, mood, history: [] });
      setTask(res.data.task || 'Record a 45s micro-task');
    }catch(e){
      console.warn(e);
      setTask('Record a 45s micro-task about one small win.');
    }
  }

  async function startRecording(){
    try{
      const p = await Audio.requestPermissionsAsync();
      if(!p.granted) return Alert.alert('Permission required');
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true });
      const recording = new Audio.Recording();
      await recording.prepareToRecordAsync(Audio.RECORDING_OPTIONS_PRESET_HIGH_QUALITY);
      await recording.startAsync();
      recordingRef.current = recording;
      setIsRecording(true);
    }catch(e){ console.error(e); Alert.alert('Recording failed'); }
  }

  async function stopRecordingAndUpload(){
    try{
      const recording = recordingRef.current;
      if(!recording) return;
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      setIsRecording(false);
      # Read file content and upload
    except(e){ console.error(e); Alert.alert('Upload error'); }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Micro-Habit Voice Coach</Text>
      <Text>Streak: 0</Text>
      {phase === 'onboarding' && (
        <>
          <TextInput placeholder="Small goal" value={goal} onChangeText={setGoal} style={styles.input} />
          <Button title="Create My Micro-Habit Journey" onPress={async ()=>{ await fetchTask(); setPhase('home'); }} />
        </>
      )}
      {phase === 'home' && (
        <>
          <Text style={styles.task}>{task}</Text>
          <Button title="Generate new task" onPress={fetchTask} />
          <Button title="Record now" onPress={() => setPhase('record')} />
          <FlatList data={sessions} keyExtractor={i=>i.id} renderItem={({item}) => (<View style={{padding:8}}><Text>{item.date}</Text><Text>{item.task}</Text></View>)} />
        </>
      )}
      {phase === 'record' && (
        <>
          <Text>{task}</Text>
          {!isRecording ? <Button title="Start Recording" onPress={startRecording} /> : <Button title="Stop & Upload" onPress={stopRecordingAndUpload} />}
          <Button title="Back" onPress={()=>setPhase('home')} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container:{flex:1,padding:20,backgroundColor:'#fff'},
  title:{fontSize:22,fontWeight:'700',marginBottom:10},
  input:{borderWidth:1,borderColor:'#ddd',padding:8,marginBottom:10},
  task:{marginVertical:12,fontSize:16}
});
